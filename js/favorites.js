import { get, set } from "./storage.js";

export function getFavorites() {
  return get("favorites", []);
}

export function isFavorite(id) {
  return getFavorites().includes(id);
}

export function toggleFavorite(id) {
  const favs = getFavorites();
  const idx = favs.indexOf(id);
  if (idx >= 0) {
    favs.splice(idx, 1);
  } else {
    favs.push(id);
  }
  set("favorites", favs);
  return favs.includes(id);
}
