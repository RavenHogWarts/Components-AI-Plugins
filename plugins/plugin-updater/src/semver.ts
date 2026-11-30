interface ParsedVersion {
  readonly core: readonly number[];
  readonly prerelease: readonly string[];
}

const ZERO: ParsedVersion = { core: [0], prerelease: [] };

/** 解析 semver（允许省略 v 前缀、可选预发布/构建元数据）；不合法返回 null。 */
export function parseVersion(input: string): ParsedVersion | null {
  const match = /^v?(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(input.trim());
  if (!match) return null;
  return { core: match[1].split('.').map(Number), prerelease: match[2] ? match[2].split('.') : [] };
}

/** 比较两个版本：a>b 返回正数，a<b 返回负数，相等返回 0。无法解析的一方按 0.0.0 处理。 */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a) ?? ZERO;
  const right = parseVersion(b) ?? ZERO;
  const length = Math.max(left.core.length, right.core.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (left.core[index] ?? 0) - (right.core[index] ?? 0);
    if (diff !== 0) return diff;
  }
  if (left.prerelease.length === 0 || right.prerelease.length === 0) {
    return right.prerelease.length - left.prerelease.length;
  }
  return comparePrerelease(left.prerelease, right.prerelease);
}

/** semver 预发布段规则：数值标识按数值比较且小于字母标识；段数少者更小。 */
function comparePrerelease(a: readonly string[], b: readonly string[]): number {
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    const leftNumeric = /^\d+$/.test(left);
    const rightNumeric = /^\d+$/.test(right);
    if (leftNumeric && rightNumeric) {
      const diff = Number(left) - Number(right);
      if (diff !== 0) return diff;
    } else if (leftNumeric !== rightNumeric) {
      return leftNumeric ? -1 : 1;
    } else if (left !== right) {
      return left < right ? -1 : 1;
    }
  }
  return 0;
}
