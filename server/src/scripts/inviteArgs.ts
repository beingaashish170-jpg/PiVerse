/** Reads `you@example.com [--role editor | --role=editor]`. Anything else unknown gives role '' so the command stops. */
export function parseInviteArgs(args: string[]): { address: string | undefined; role: string } {
  let role = 'admin';
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? '';
    if (a === '--role') role = args[++i] ?? '';
    else if (a.startsWith('--role=')) role = a.slice('--role='.length);
    else if (a.startsWith('--')) return { address: undefined, role: '' };
    else rest.push(a);
  }
  return { address: rest[0], role };
}
