export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  if (/^sipp:\/{2,3}home\/?$/i.test(path)) return '/';
  if (/^sipp:\/{2,3}custom-log\/?$/i.test(path)) return '/?customLog=1';
  return path;
}
