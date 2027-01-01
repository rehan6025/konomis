import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface ILocalHandoffStore {
  readonly filePath: string;
  write(markdown: string): Promise<string>;
  read(): Promise<string | null>;
}

export class FileLocalHandoffStore implements ILocalHandoffStore {
  readonly filePath: string;

  constructor(cwd: string = process.env.KONOMIS_REPO_PATH || process.cwd()) {
    this.filePath = path.join(cwd, ".konomis", "HANDOFF.md");
  }

  async write(markdown: string): Promise<string> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, markdown, "utf8");
    return this.filePath;
  }

  async read(): Promise<string | null> {
    try {
      return await readFile(this.filePath, "utf8");
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        return null;
      }
      throw err;
    }
  }
}
