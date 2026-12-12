// For non-binding hints only. Always pass the original source to the dialect parser.
export function maskSqlLiterals(sql: string): string {
  return sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`[^`]*`|\[[^\]]*\]/g,
    (token) => token.replace(/[^\n]/g, ' '));
}

export function suggestsMySql(source: string): boolean {
  return /\bAUTO_INCREMENT\b/i.test(maskSqlLiterals(source));
}
