/// <reference types="vite/client" />
/// <reference types="@vitejs/plugin-react" />

declare module '*.css' {
  const content: string;
  export default content;
}