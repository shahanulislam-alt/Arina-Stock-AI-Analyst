// Android's trusted web activity starts on this path. Keep purchases out of this surface.
export const playMode =
  location.pathname === "/play" || location.pathname.startsWith("/play/");
