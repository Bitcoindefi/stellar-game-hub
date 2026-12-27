//! The 2048 of `src/lib/replay/engine-2048.js`. The rules are written in
//! `docs/verified-runs.md`; the two versions are held together by
//! `contracts/vectors/2048.json`.
//!
//! The board is one number of 64 bits, which makes a move about four times
//! cheaper than with an array of cells.

/// The longest run the contract replays. It has to match `MAX_MOVES` in the
/// JavaScript engine and the limit written in `docs/verified-runs.md`.
pub const MAX_MOVES: u32 = 8_000;

const SIZE: u32 = 4;
const CELLS: u32 = SIZE * SIZE;

/// Exponent of the tile that earns each badge, in bit order: 512, 1024, 2048,
/// 4096 and 8192.
const BADGE_EXPONENTS: [u32; 5] = [9, 10, 11, 12, 13];

/// Bits of a cell. A move adds a tile of 4 at most, so the tiles of the longest
/// run add up to less than 32,768, and an exponent of 15 can never appear.
const CELL_BITS: u32 = 4;
const CELL_MASK: u32 = (1 << CELL_BITS) - 1;
const _: () = assert!(4 * (MAX_MOVES + 2) < 1 << CELL_MASK);

/// The lowest bit of every cell.
const ONE_PER_CELL: u64 = 0x1111_1111_1111_1111;

/// xoshiro128**, seeded with the first 16 bytes of the board seed.
#[derive(Clone)]
struct Rng([u32; 4]);

impl Rng {
    fn new(seed: &[u8; 32]) -> Self {
        let mut state = [0u32; 4];
        for (word, bytes) in state.iter_mut().zip(seed.chunks_exact(4)) {
            *word = u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
        }
        // The generator never leaves the all zero state.
        if state == [0; 4] {
            state[0] = 1;
        }
        Rng(state)
    }

    fn next(&mut self) -> u32 {
        let s = &mut self.0;
        let result = s[1].wrapping_mul(5).rotate_left(7).wrapping_mul(9);
        let t = s[1] << 9;
        s[2] ^= s[0];
        s[3] ^= s[1];
        s[1] ^= s[2];
        s[0] ^= s[3];
        s[2] ^= t;
        s[3] = s[3].rotate_left(11);
        result
    }
}

#[derive(Clone)]
pub struct Game {
    /// Cell `x * 4 + y` is column `x` from the left, row `y` from the top, and
    /// takes four bits, the first cell being the lowest. It holds an exponent: 0
    /// is an empty cell, 1 a 2, 2 a 4 and so on.
    board: u64,
    rng: Rng,
    pub score: u64,
}

impl Game {
    pub fn new(seed: &[u8; 32]) -> Self {
        let mut game = Game {
            board: 0,
            rng: Rng::new(seed),
            score: 0,
        };
        game.spawn();
        game.spawn();
        game
    }

    /// Plays one move: 0 up, 1 right, 2 down, 3 left. Returns `false`, and
    /// leaves the game as it was, when no tile can move that way.
    pub fn play(&mut self, direction: u8) -> bool {
        // The four cells of a column are next to each other in the number. Left
        // and right become up and down by turning rows into columns.
        let sideways = direction % 2 == 1;
        let to_last_cell = direction == 1 || direction == 2;
        let before = if sideways {
            transpose(self.board)
        } else {
            self.board
        };
        let mut after = 0;
        for column in 0..SIZE {
            let shift = column * SIZE * CELL_BITS;
            let tiles = (before >> shift) as u32 & 0xFFFF;
            after |= u64::from(self.slide(tiles, to_last_cell)) << shift;
        }
        if after == before {
            return false;
        }
        self.board = if sideways { transpose(after) } else { after };
        self.spawn();
        true
    }

    /// Slides and merges the four cells of one column, towards the first cell or
    /// the last one, and adds the merges to the score.
    ///
    /// Not inlined, because it would be unrolled 16 times. The network charges
    /// rent for every instruction in the code, and that is more than what these
    /// calls cost.
    #[inline(never)]
    fn slide(&mut self, tiles: u32, to_last_cell: bool) -> u32 {
        // Where the cell at `step` from the edge is.
        let shift = |step: u32| {
            let cell = if to_last_cell { SIZE - 1 - step } else { step };
            cell * CELL_BITS
        };
        let mut result = 0;
        let mut target = 0;
        // Exponent that can still merge into the tile at `target - 1`.
        let mut last = 0;
        for step in 0..SIZE {
            let exponent = tiles >> shift(step) & CELL_MASK;
            if exponent == 0 {
                continue;
            }
            if exponent == last {
                // One more in the exponent of the tile that is already there.
                result += 1 << shift(target - 1);
                self.score += 1 << (exponent + 1);
                last = 0;
            } else {
                result |= exponent << shift(target);
                target += 1;
                last = exponent;
            }
        }
        result
    }

    /// Adds a tile. Always two draws: first its value, then its cell. There is
    /// a free cell every time, because this runs on a new board or after a move
    /// that slid or merged something.
    fn spawn(&mut self) {
        let exponent = if self.rng.next().is_multiple_of(10) {
            2
        } else {
            1
        };
        let mut free = self.free_cells();
        for _ in 0..self.rng.next() % free.count_ones() {
            // Clears the lowest bit that is set.
            free &= free - 1;
        }
        self.board |= exponent << free.trailing_zeros();
    }

    /// The lowest bit of every empty cell.
    fn free_cells(&self) -> u64 {
        let pairs = self.board | self.board >> 2;
        !(pairs | pairs >> 1) & ONE_PER_CELL
    }

    fn exponent(&self, cell: u32) -> u32 {
        (self.board >> (cell * CELL_BITS)) as u32 & CELL_MASK
    }

    /// No free cells and no equal neighbours: no move is left.
    pub fn is_over(&self) -> bool {
        (0..CELLS).all(|cell| {
            let exponent = self.exponent(cell);
            exponent != 0
                && (cell % SIZE == SIZE - 1 || exponent != self.exponent(cell + 1))
                && (cell >= CELLS - SIZE || exponent != self.exponent(cell + SIZE))
        })
    }

    /// Tiles only leave the board to become a bigger one, so the biggest one of
    /// the game is still there.
    pub fn badges(&self) -> u32 {
        let biggest = (0..CELLS).map(|cell| self.exponent(cell)).max();
        BADGE_EXPONENTS
            .iter()
            .enumerate()
            .filter(|(_, exponent)| biggest >= Some(**exponent))
            .fold(0, |mask, (bit, _)| mask | 1 << bit)
    }

    #[cfg(test)]
    pub fn board(&self) -> [u8; CELLS as usize] {
        core::array::from_fn(|cell| self.exponent(cell as u32) as u8)
    }
}

/// Turns rows into columns: swaps two cells in each block of 2 by 2, and then
/// two of the four blocks.
fn transpose(board: u64) -> u64 {
    let swap = |board: u64, lower: u64, distance: u32| {
        let changes = (board ^ board >> distance) & lower;
        board ^ changes ^ changes << distance
    };
    let board = swap(board, 0x0000_F0F0_0000_F0F0, 3 * CELL_BITS);
    swap(board, 0x0000_0000_FF00_FF00, 6 * CELL_BITS)
}
