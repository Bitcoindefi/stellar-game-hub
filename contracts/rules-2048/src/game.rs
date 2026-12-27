//! The 2048 of `src/lib/replay/engine-2048.js`, move by move. The rules are
//! written in `docs/verified-runs.md`; the two versions are held together by
//! `contracts/vectors/2048.json`.

/// The longest run the contract replays. It has to match `MAX_MOVES` in the
/// JavaScript engine and the limit written in `docs/verified-runs.md`.
pub const MAX_MOVES: u32 = 8_000;

const SIZE: usize = 4;
const CELLS: usize = SIZE * SIZE;

/// Exponent of the tile that earns each badge, in bit order: 512, 1024, 2048,
/// 4096 and 8192.
const BADGE_EXPONENTS: [u8; 5] = [9, 10, 11, 12, 13];

/// xoshiro128**, seeded with the first 16 bytes of the board seed.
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

pub struct Game {
    /// Exponents: 0 is an empty cell, 1 a 2, 2 a 4 and so on. Cell `x * 4 + y`
    /// is column `x` from the left, row `y` from the top.
    board: [u8; CELLS],
    rng: Rng,
    pub score: u64,
    max_exponent: u8,
}

impl Game {
    pub fn new(seed: &[u8; 32]) -> Self {
        let mut game = Game {
            board: [0; CELLS],
            rng: Rng::new(seed),
            score: 0,
            max_exponent: 0,
        };
        game.spawn();
        game.spawn();
        game
    }

    /// Plays one move: 0 up, 1 right, 2 down, 3 left. Returns `false`, and
    /// leaves the game as it was, when no tile can move that way.
    pub fn play(&mut self, direction: u8) -> bool {
        let mut moved = false;
        for line in 0..SIZE {
            let mut target = 0;
            // Exponent that can still merge into the tile at `target - 1`.
            let mut last = 0;
            for step in 0..SIZE {
                let from = line_cell(direction, line, step);
                let exponent = self.board[from];
                if exponent == 0 {
                    continue;
                }
                self.board[from] = 0;
                let to;
                if exponent == last {
                    let merged = exponent + 1;
                    to = line_cell(direction, line, target - 1);
                    self.board[to] = merged;
                    self.score += 1u64 << merged;
                    self.max_exponent = self.max_exponent.max(merged);
                    last = 0;
                } else {
                    to = line_cell(direction, line, target);
                    self.board[to] = exponent;
                    last = exponent;
                    target += 1;
                }
                moved |= to != from;
            }
        }
        if moved {
            self.spawn();
        }
        moved
    }

    /// No free cells and no equal neighbours: no move is left.
    pub fn is_over(&self) -> bool {
        (0..CELLS).all(|cell| {
            let exponent = self.board[cell];
            exponent != 0
                && (cell % SIZE == SIZE - 1 || exponent != self.board[cell + 1])
                && (cell >= CELLS - SIZE || exponent != self.board[cell + SIZE])
        })
    }

    pub fn badges(&self) -> u32 {
        BADGE_EXPONENTS
            .iter()
            .enumerate()
            .filter(|(_, exponent)| self.max_exponent >= **exponent)
            .fold(0, |mask, (bit, _)| mask | 1 << bit)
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
        let free = self.board.iter().filter(|cell| **cell == 0).count() as u32;
        let chosen = (self.rng.next() % free) as usize;
        if let Some(cell) = self
            .board
            .iter_mut()
            .filter(|cell| **cell == 0)
            .nth(chosen)
        {
            *cell = exponent;
        }
        self.max_exponent = self.max_exponent.max(exponent);
    }

    #[cfg(test)]
    pub fn board(&self) -> [u8; CELLS] {
        self.board
    }
}

/// The cell at `step` of a line, counting from the edge the tiles are pushed to.
fn line_cell(direction: u8, line: usize, step: usize) -> usize {
    match direction {
        0 => line * SIZE + step,
        1 => (SIZE - 1 - step) * SIZE + line,
        2 => line * SIZE + (SIZE - 1 - step),
        _ => step * SIZE + line,
    }
}
