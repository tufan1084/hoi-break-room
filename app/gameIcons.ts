// Proper vector icons per game (react-icons) — used on the hub cards and the hero
// dial instead of plain emoji, so the product reads less "toy".
import type { IconType } from "react-icons";
import { FaSmoking } from "react-icons/fa";
import { FiShoppingCart } from "react-icons/fi";

export const GAME_ICONS: Record<string, IconType> = {
  "smoke-break": FaSmoking,
  "fake-cart": FiShoppingCart,
};
