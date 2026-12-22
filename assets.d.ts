// Images imported from code resolve to their URL (Vite)
declare module '*.svg' {
  const src: string;
  export default src;
}
