import { initials } from "./initials";

test("the first letter of the first and last words, in capitals (R-AUTH-6)", () => {
  expect(initials("Ana Ruiz")).toBe("AR");
  expect(initials("emma hughes")).toBe("EH");
});

test("one word gives one letter; three words give the first and last", () => {
  expect(initials("Cher")).toBe("C");
  expect(initials("Ana María de la Cruz")).toBe("AC");
  expect(initials("  Ben   Van Ode  ")).toBe("BO");
});

test("an email gives its first letter", () => {
  expect(initials("casey@example.com")).toBe("C");
});

test("nothing gives nothing", () => {
  expect(initials(null)).toBe("");
  expect(initials(undefined)).toBe("");
  expect(initials("   ")).toBe("");
});
