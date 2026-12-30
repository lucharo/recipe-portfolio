/** Which web addresses the link reader may open: public websites, and nothing inside anybody's network. */

const v4 = (ip: string) => ip.split(".").reduce((number, part) => number * 256 + Number(part), 0);

// https://www.iana.org/assignments/iana-ipv4-special-registry
const NOT_PUBLIC = [
  "0.0.0.0/8", // this network
  "10.0.0.0/8", // private
  "100.64.0.0/10", // carrier NAT, and one cloud's metadata
  "127.0.0.0/8", // loopback
  "168.63.129.16/32", // Azure's own service, on a public number
  "169.254.0.0/16", // link-local, and most clouds' metadata
  "172.16.0.0/12", // private
  "192.0.0.0/24", // protocols, and one cloud's metadata
  "192.0.2.0/24", // examples
  "192.88.99.0/24", // old 6to4 relays
  "192.168.0.0/16", // private
  "198.18.0.0/15", // speed tests
  "198.51.100.0/24", // examples
  "203.0.113.0/24", // examples
  "224.0.0.0/3", // multicast, reserved and broadcast
].map((range) => {
  const [start, bits] = range.split("/");
  return { start: v4(start), size: 2 ** (32 - Number(bits)) };
});

const isPublicV4 = (ip: string) => {
  const number = v4(ip);
  return !NOT_PUBLIC.some(({ start, size }) => number >= start && number < start + size);
};

const isPublicV6 = (ip: string) => {
  // Only 2000::/3 is public, so loopback, private, link-local, multicast and IPv4-mapped are out already.
  const [first, second] = ip.split(":").map((group) => parseInt(group || "0", 16));
  if (!(first >= 0x2000 && first < 0x4000)) return false;
  // Inside it: tunnels and protocols (2001::/23), examples (2001:db8::/32, 3fff::/20), and 6to4, which wraps an IPv4 address.
  if (first === 0x2001 && (second < 0x200 || second === 0xdb8)) return false;
  return first !== 0x2002 && !(first === 0x3fff && second < 0x1000);
};

/** True only for an address we understand and know to be public. */
export const isPublicIp = (ip: string): boolean => {
  if (/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/.test(ip)) return isPublicV4(ip);
  return /^[\da-f]{1,4}:[\da-f:.]+$/i.test(ip) && isPublicV6(ip);
};

const INSIDE = /(?:^|\.)(?:localhost|local|internal|home\.arpa)$/;

/** Checks a link before anything is looked up. */
export const checkLink = (link: string | URL, from?: URL): URL | "bad-link" | "private" => {
  let url: URL;
  try {
    url = new URL(link, from);
  } catch {
    return "bad-link";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "bad-link";
  // URL has already dropped a default port, and turned 2130706433, 0x7f.1 and 0177.0.0.1 into 127.0.0.1.
  const name = url.hostname;
  const isIp = name.startsWith("[") || /(?:^|\.)\d+$/.test(name);
  if (url.port || url.username || url.password || isIp || !name.includes(".") || name.endsWith(".") || INSIDE.test(name)) return "private";
  return url;
};
