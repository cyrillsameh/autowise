export const today = () => new Date().toISOString().slice(0, 10);

export const rules = {
  name: (x) => (!String(x || "").trim() ? "Name is required" : String(x).trim().length < 2 ? "Name is too short" : String(x).length > 60 ? "Name is too long" : ""),
  phone: (x) => (/^[0-9+\-\s()]{5,20}$/.test(String(x || "").trim()) ? "" : "Enter a valid phone number (digits, +, -, spaces)"),
  username: (x) => (/^[A-Za-z0-9_.-]{3,30}$/.test(String(x || "")) ? "" : "3 to 30 letters, numbers, dots, dashes or underscores"),
  password: (x) => (String(x || "").length >= 8 ? "" : "At least 8 characters"),
  required: (label) => (x) => (String(x || "").trim() ? "" : label + " is required"),
  futureDate: (x) => (!x ? "Pick a date" : x < today() ? "The date cannot be in the past" : ""),
  positive: (label) => (x) => (Number(x) > 0 && Number(x) <= 1e9 ? "" : label + " must be a positive number")
};
