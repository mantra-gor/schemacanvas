import type { Token } from './tokenizer';

/** Cursor over the tokens of one statement or of one column definition */
export class TokenReader {
    private index = 0;

    constructor(
        private readonly sql: string,
        readonly tokens: Token[],
        /** SQLite takes 'text' as a name where only a name makes sense */
        private readonly stringsAreNames = false
    ) {}

    get done(): boolean {
        return this.index >= this.tokens.length;
    }

    get position(): number {
        return this.index;
    }

    get line(): number {
        const token = this.tokens[Math.min(this.index, this.tokens.length - 1)];
        return token?.line ?? 1;
    }

    peek(offset = 0): Token | undefined {
        return this.tokens[this.index + offset];
    }

    next(): Token | undefined {
        return this.tokens[this.index++];
    }

    /** True when the upcoming tokens are exactly these keywords */
    is(...keywords: string[]): boolean {
        return keywords.every(
            (keyword, offset) => this.peek(offset)?.upper === keyword
        );
    }

    isAny(keywords: ReadonlySet<string>): boolean {
        const token = this.peek();
        return token?.type === 'word' && keywords.has(token.upper);
    }

    accept(...keywords: string[]): boolean {
        if (!this.is(...keywords)) return false;
        this.index += keywords.length;
        return true;
    }

    identifier(): string | undefined {
        const token = this.peek();
        const isName =
            token?.type === 'word' ||
            token?.type === 'quoted' ||
            (this.stringsAreNames && token?.type === 'string');
        if (!isName) return undefined;
        this.index++;
        return token.value;
    }

    /** Consumes `( ... )` and returns the tokens inside, or undefined */
    group(): Token[] | undefined {
        if (!this.is('(')) return undefined;
        const start = ++this.index;
        let depth = 1;
        while (!this.done) {
            const token = this.next()!;
            if (token.upper === '(') depth++;
            else if (token.upper === ')' && --depth === 0) {
                return this.tokens.slice(start, this.index - 1);
            }
        }
        return this.tokens.slice(start);
    }

    /** Consumes one token, or a whole parenthesised group */
    skip(): void {
        if (!this.group()) this.index++;
    }

    /**
     * Consumes an expression: always at least one token, then everything up
     * to a top-level token for which `isEnd` is true.
     */
    expression(isEnd: (reader: TokenReader) => boolean): string {
        const first = this.index;
        this.skip();
        while (!this.done && !isEnd(this)) this.skip();
        return this.text(this.tokens.slice(first, this.index));
    }

    /** Consumes and returns every remaining token */
    rest(): Token[] {
        const tokens = this.tokens.slice(this.index);
        this.index = this.tokens.length;
        return tokens;
    }

    text(tokens: Token[]): string {
        if (tokens.length === 0) return '';
        return this.sql
            .slice(tokens[0].start, tokens[tokens.length - 1].end)
            .trim();
    }

    sub(tokens: Token[]): TokenReader {
        return new TokenReader(this.sql, tokens, this.stringsAreNames);
    }
}

/** Splits on top-level commas; `<` `>` nest only inside generic types. */
export const splitByComma = (tokens: Token[]): Token[][] => {
    const parts: Token[][] = [];
    let current: Token[] = [];
    let depth = 0;
    let angleDepth = 0;

    tokens.forEach((token, index) => {
        const { upper } = token;
        if (upper === '(' || upper === '[' || upper === '{') depth++;
        else if (upper === ')' || upper === ']' || upper === '}') depth--;
        else if (
            upper === '<' &&
            (angleDepth > 0 ||
                ['ARRAY', 'STRUCT', 'RANGE', 'TABLE'].includes(
                    tokens[index - 1]?.upper
                ))
        ) {
            angleDepth++;
        } else if (upper === '>' && angleDepth > 0) angleDepth--;

        if (upper === ',' && depth === 0 && angleDepth === 0) {
            parts.push(current);
            current = [];
        } else {
            current.push(token);
        }
    });
    parts.push(current);

    return parts.filter((part) => part.length > 0);
};
