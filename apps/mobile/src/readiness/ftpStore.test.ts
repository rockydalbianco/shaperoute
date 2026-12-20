import type { KeptValue } from "../storage/keptValue";
import { ftpFrom20Min, ftpOf, ftpStore, isFtp } from "./ftpStore";

function memory(): KeptValue & { value: unknown } {
  const box = {
    value: null as unknown,
    load: () => box.value,
    save: (value: unknown) => {
      box.value = value;
      return true;
    },
  };
  return box;
}

describe("isFtp", () => {
  it("takes whole watts from 50 to 600", () => {
    expect(isFtp(50)).toBe(true);
    expect(isFtp(250)).toBe(true);
    expect(isFtp(600)).toBe(true);
  });

  it("refuses anything else", () => {
    for (const value of [49, 601, 250.5, Number.NaN, Infinity, "250", null]) {
      expect(isFtp(value)).toBe(false);
    }
  });
});

describe("ftpFrom20Min", () => {
  it("takes 95% of the 20-minute average, rounded", () => {
    expect(ftpFrom20Min(263)).toBe(250);
    expect(ftpFrom20Min(200)).toBe(190);
    expect(ftpFrom20Min(201)).toBe(191);
  });

  it("gives nothing outside the FTPs MuW takes", () => {
    expect(ftpFrom20Min(52)).toBeNull();
    expect(ftpFrom20Min(700)).toBeNull();
    expect(ftpFrom20Min(Number.NaN)).toBeNull();
  });
});

describe("ftpOf", () => {
  it("reads the FTP the file holds, and nothing else", () => {
    expect(ftpOf({ ftpW: 250 })).toBe(250);
    expect(ftpOf({ ftpW: 20 })).toBeNull();
    expect(ftpOf({ ftp: 250 })).toBeNull();
    expect(ftpOf(250)).toBeNull();
    expect(ftpOf(null)).toBeNull();
  });
});

describe("ftpStore", () => {
  it("keeps the FTP and takes it back", () => {
    const file = memory();
    const store = ftpStore(() => file);
    expect(store.keep(250)).toBe(true);
    expect(file.value).toEqual({ ftpW: 250 });
    expect(store.load()).toBe(250);
    expect(store.keep(null)).toBe(true);
    expect(file.value).toBeNull();
    expect(store.load()).toBeNull();
  });

  it("refuses an FTP out of bounds and keeps the one before", () => {
    const file = memory();
    const store = ftpStore(() => file);
    store.keep(250);
    expect(store.keep(900)).toBe(false);
    expect(store.keep(240.5)).toBe(false);
    expect(store.load()).toBe(250);
  });

  it("says when the phone refuses, and tells nobody", () => {
    const store = ftpStore(() => ({ load: () => null, save: () => false }));
    const told = jest.fn();
    store.subscribe(told);
    expect(store.keep(250)).toBe(false);
    expect(told).not.toHaveBeenCalled();
  });

  it("tells who listens after each FTP kept, until they stop", () => {
    const file = memory();
    const store = ftpStore(() => file);
    const told = jest.fn();
    const stop = store.subscribe(told);
    store.keep(250);
    store.keep(900);
    expect(told).toHaveBeenCalledTimes(1);
    stop();
    store.keep(null);
    expect(told).toHaveBeenCalledTimes(1);
  });
});
