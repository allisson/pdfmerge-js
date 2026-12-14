declare module "@gs-wasm/gs.js" {
  const createGs: (options: {
    locateFile: (path: string) => string;
    print?: (text: string) => void;
    printErr?: (text: string) => void;
  }) => Promise<unknown>;
  export default createGs;
}
