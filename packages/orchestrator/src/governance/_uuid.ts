let counter = 0;
export function v4(): string {
  counter++;
  const hex = () =>
    Math.floor(Math.random() * 0xffff)
      .toString(16)
      .padStart(4, "0");
  const timestamp = Date.now().toString(16).padStart(12, "0");
  return (
    timestamp.slice(0, 8) +
    "-" +
    timestamp.slice(8, 12) +
    "-4" +
    hex().slice(1) +
    "-" +
    hex() +
    "-" +
    counter.toString(16).padStart(12, "0")
  );
}
