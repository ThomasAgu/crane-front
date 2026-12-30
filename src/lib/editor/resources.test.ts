import { expect, it, test } from "vitest";
import { fromResources, resourcesProblem, toResources } from "./resources";

const complete = { limits: { cpus: "0.5", memory: "256M" }, max: { cpus: "1", memory: "512M" } };

it("convierte los campos del laboratorio y los vuelve a leer", () => {
  const fields = { cpus: "0.5", memory: "256", maxCpus: "1", maxMemory: "512" };
  expect(toResources({ ...fields, cpus: " 0,5 " })).toEqual(complete);
  expect(fromResources(complete)).toEqual(fields);
  expect(fromResources({ limits: { memory: "1.5g" } }).memory).toBe("1536");
});

it("sin límites no manda nada", () => {
  expect(toResources({ cpus: " ", memory: "" })).toBeUndefined();
  expect(fromResources(null)).toEqual({ cpus: "", memory: "", maxCpus: "", maxMemory: "" });
});

test.each([
  [undefined, null], [complete, null], [{ limits: { cpus: "2" } }, null],
  [{ limits: { cpus: "mucha" } }, /CPU en núcleos/], [{ limits: { cpus: "0" } }, /CPU en núcleos/],
  [{ limits: { memory: "xM" } }, /memoria en MB/], [{ limits: { memory: "1M" } }, /memoria en MB/],
  [{ max: { cpus: "1" } }, /máximo necesita/], [{ limits: { memory: "512M" }, max: { memory: "256M" } }, /máximo necesita/],
])("revisa %j", (resources, problem) => {
  if (problem) expect(resourcesProblem(resources)).toMatch(problem);
  else expect(resourcesProblem(resources)).toBeNull();
});
