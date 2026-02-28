import { NL2CypherParser } from "./parser";
import { NL2CypherResult } from "./types";

export class NL2CypherService {
  private parser: NL2CypherParser;

  constructor(private text: string) {
    this.parser = new NL2CypherParser(text);
  }

  async parse(): Promise<NL2CypherResult> {
    return this.parser.parse();
  }

  static async parseQuery(text: string): Promise<NL2CypherResult> {
    const service = new NL2CypherService(text);
    return service.parse();
  }
}

export * from "./types";
export * from "./parser";
