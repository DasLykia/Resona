// Images imported from code resolve to their URL (Vite)
declare module '*.png' {
  const src: string;
  export default src;
}
