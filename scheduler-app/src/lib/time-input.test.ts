import test from "node:test";
import assert from "node:assert/strict";
import { formatTimeInput, parseTimeInput, timeFromParts, timeInputError, timePickerParts, timeWithinRange } from "./time-input";

test("time entry accepts canonical and readable times without a date or time-zone conversion", () => {
  for (const [input, expected] of [["09:30", "09:30"], ["7:05", "07:05"], ["9:30 am", "09:30"], [" 6:45 P.M. ", "18:45"], ["12:00am", "00:00"], ["12:00 pm", "12:00"], ["23:59", "23:59"]]) assert.equal(parseTimeInput(input), expected);
});
test("time entry rejects invalid hours, minutes and unsupported seconds", () => {
  for (const input of ["", "24:00", "00:30 am", "13:00 pm", "12:60", "1:5", "-1:20", "09:30:15", "today", "1.5:00"]) assert.equal(parseTimeInput(input), null, input);
});
test("picker parts and display distinguish noon from midnight", () => {
  assert.deepEqual(timePickerParts("00:00"), { hour: "12", minute: "00", period: "AM" });
  assert.deepEqual(timePickerParts("12:00"), { hour: "12", minute: "00", period: "PM" });
  assert.deepEqual(timePickerParts("23:59"), { hour: "11", minute: "59", period: "PM" });
  assert.equal(timeFromParts("12", "00", "AM"), "00:00");
  assert.equal(timeFromParts("12", "00", "PM"), "12:00");
  assert.equal(timeFromParts("9", "5", "PM"), "21:05");
  assert.equal(formatTimeInput("00:00"), "12:00 am");
  assert.equal(formatTimeInput("23:59"), "11:59 pm");
});
test("picker parts reject blanks, out-of-range and fractional values", () => {
  for (const [hour, minute] of [["", "30"], ["0", "30"], ["13", "30"], ["8", "60"], ["8", "-1"], ["1.5", "30"], ["8", ""]]) assert.equal(timeFromParts(hour, minute, "AM"), null);
});
test("time bounds include their endpoints and support ranges spanning midnight", () => {
  assert.equal(timeWithinRange("09:00", "09:00", "17:00"), true);
  assert.equal(timeWithinRange("17:00", "09:00", "17:00"), true);
  assert.equal(timeWithinRange("08:59", "09:00", "17:00"), false);
  assert.equal(timeWithinRange("23:00", "22:00", "02:00"), true);
  assert.equal(timeWithinRange("01:00", "22:00", "02:00"), true);
  assert.equal(timeWithinRange("12:00", "22:00", "02:00"), false);
});

test("input errors distinguish optional blanks, missing times, bad formats and bounds", () => {
  assert.equal(timeInputError(""), "");
  assert.equal(timeInputError("", true), "Choose a time.");
  assert.match(timeInputError("25:00"), /Enter a time/);
  assert.match(timeInputError("08:00", false, "09:00", "17:00"), /allowed range/);
  assert.equal(timeInputError("9:30 am", true, "09:00", "17:00"), "");
});
