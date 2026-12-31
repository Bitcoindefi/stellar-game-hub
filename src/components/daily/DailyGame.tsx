"use client";

import { createContext, useContext } from "react";
import { dailyGame, getDailyGame } from "@/lib/daily/game";
import type { GameManifest } from "@/lib/games/types";

const Chosen = createContext<string | null>(null);

/** De qué juego es el desafío que se ve adentro. Sin esto, es el principal. */
export function DailyGame({ id, children }: { id: string; children: React.ReactNode }) {
  return <Chosen value={id}>{children}</Chosen>;
}

/** El juego del desafío que se está viendo. null si está apagado o si ese juego no tiene desafío. */
export function useDailyGame(): GameManifest | null {
  const id = useContext(Chosen);
  return id === null ? dailyGame : getDailyGame(id);
}
