export function envelope(data, status = 200, msg = "") {
  return { status, data, msg };
}
