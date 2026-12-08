// The admin's own subject, with its placeholders filled in. Without a year,
// {year} is left out along with the space before it.
export function fillSubject(
  template: string,
  values: { year: number | null; server: string; name: string },
): string {
  return template
    .replace(/\s*\{year\}/g, () =>
      values.year === null ? '' : ` ${values.year}`,
    )
    .replace(/\{server\}/g, () => values.server)
    .replace(/\{name\}/g, () => values.name)
    .trim()
}
