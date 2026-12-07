const paths = {
  external: ["M14 3h7v7m0-7L10 14", "M10 3H3v18h18v-7"],
  help: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M9 8a3 3 0 0 1 6 0c0 2-3 2-3 5", "M12 17h.01"],
  upload: ["M12 16V3m-5 5 5-5 5 5", "M3 16v5h18v-5"],
  edit: ["m16 3 5 5-13 13H3v-5L16 3Z", "m13 6 5 5"],
  copy: ["M9 9h12v12H9z", "M15 9V3H3v12h6"],
  trash: ["M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"],
  close: ["M6 6l12 12M6 18 18 6"],
  list: ["M8 6h13M8 12h13M8 18h13", "M3 6h.01M3 12h.01M3 18h.01"],
  search: ["M21 21l-6-6", "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0"],
  chat: ["M21 11a8 8 0 0 1-8 8H9l-5 3v-6a8 8 0 0 1-1-4 8 8 0 0 1 8-8h2a8 8 0 0 1 8 7Z", "M8 10h8m-8 4h5"],
  thumb: ["M7 10v12", "M15 6l-1 4h6a2 2 0 0 1 2 2.6l-2.3 8a2 2 0 0 1-2 1.4H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2a2 2 0 0 0 1.8-1.1L12 2a3.2 3.2 0 0 1 3 4Z"],
  info: ["M12 11v6", "M12 7h.01", "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0"],
  minus: ["M5 12h14"],
  plus: ["M12 5v14M5 12h14"],
  home: ["m3 10 9-7 9 7", "M5 9v12h5v-7h4v7h5V9"],
  clock: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M12 6v6l4 2"],
  calendar: ["M8 2v4m8-4v4", "M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"],
  people: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M16 3a4 4 0 0 1 0 8", "M22 21v-2a4 4 0 0 0-3-3.87", "M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0"],
  availability: ["M8 2v4m8-4v4", "M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "m8 16 3 3 5-5"],
  userMinus: ["M15 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2", "M13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0", "M16 10h6"],
  user: ["M20 21v-2a7 7 0 0 0-14 0v2", "M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0"],
  signout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "m16 17 5-5-5-5", "M21 12H9"],
  chevron: ["m6 9 6 6 6-6"],
} as const;

export function NavigationIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name].map((path) => <path key={path} d={path} />)}</svg>;
}
