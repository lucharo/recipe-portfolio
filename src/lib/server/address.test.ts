import { expect, test } from "vitest";
import { checkLink, isPublicIp } from "./address.ts";

test.each([
  ["https://example.com/soup?a=1#top", "https://example.com/soup?a=1#top"],
  ["http://www.example.com:80/", "http://www.example.com/"],
  ["https://example.com:443/", "https://example.com/"],
  ["https://EXAMPLE.com", "https://example.com/"],
  ["https://4.example.com", "https://4.example.com/"],
  ["https://mylocal.com", "https://mylocal.com/"],
])("%s may be opened", (link, href) => {
  expect(checkLink(link)).toMatchObject({ href });
});

test.each([
  "http://127.0.0.1",
  "http://127.0.0.1:4188",
  "http://127.0.0.1.",
  "http://2130706433",
  "http://0x7f000001",
  "http://0x7f.1",
  "http://0177.0.0.1",
  "http://127.1",
  "http://①②⑦.0.0.1",
  "http://%31%32%37.0.0.1",
  "http://8.8.8.8",
  "http://[::1]",
  "http://[::ffff:127.0.0.1]",
  "http://[2606:4700::1111]",
  "http://localhost",
  "http://LOCALHOST",
  "http://app.localhost",
  "http://router",
  "http://printer.local",
  "http://metadata.google.internal",
  "http://nas.home.arpa",
  "http://localhost.",
  "http://printer.local.",
  "https://example.com.",
  "https://example.com:8443",
  "https://example.com:80",
  "https://someone@example.com",
  "https://someone:secret@example.com",
  "https://:secret@example.com",
])("%s is refused", (link) => {
  expect(checkLink(link)).toBe("private");
});

test.each(["", "soup", "ftp://example.com", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,x", "http://", "http://999.1.1.1"])(
  "%j is not a web address",
  (link) => {
    expect(checkLink(link)).toBe("bad-link");
  },
);

// The first and last address of each range, and their neighbours outside it.
test.each([
  "1.1.1.1", "9.255.255.255", "11.0.0.0", "100.63.255.255", "100.128.0.0", "126.255.255.255", "128.0.0.0",
  "168.63.129.15", "168.63.129.17", "169.253.255.255", "169.255.0.0", "172.15.255.255", "172.32.0.0", "192.167.255.255", "192.169.0.0",
  "198.17.255.255", "198.20.0.0", "223.255.255.255",
  "2606:4700::1111", "2001:200::", "2001:4860:4860::8888", "2a00::1", "2003::1", "3fff:1000::",
])("%s is public", (ip) => {
  expect(isPublicIp(ip)).toBe(true);
});

test.each([
  "0.0.0.0", "0.255.255.255", "10.0.0.0", "10.255.255.255", "100.64.0.0", "100.100.100.200", "100.127.255.255", "127.0.0.1",
  "127.255.255.255", "168.63.129.16", "169.254.0.0", "169.254.169.254", "169.254.255.255", "172.16.0.0", "172.31.255.255",
  "192.0.0.192", "192.0.2.1", "192.88.99.1", "192.168.0.0", "192.168.255.255", "198.18.0.0", "198.19.255.255", "198.51.100.1",
  "203.0.113.1", "224.0.0.0", "239.255.255.255", "240.0.0.0", "255.255.255.255",
  "::", "::1", "::ffff:8.8.8.8", "::ffff:7f00:1", "::7f00:1", "64:ff9b::7f00:1", "64:ff9b:1::1", "100::1", "fc00::1", "fd00:ec2::254",
  "fdff::1", "fe80::1", "fec0::1", "ff02::1", "2001::1", "2001:0:7f00:1::", "2001:20::1", "2001:1ff::1", "2001:db8::1", "2002:7f00:1::",
  "3fff::1", "3fff:fff::1", "5f00::1",
  "", "example.com", "1.2.3", "1.2.3.4.5", "1.2.3.4.", "256.1.1.1", "0x7f.0.0.1",
])("%j is not public", (ip) => {
  expect(isPublicIp(ip)).toBe(false);
});
