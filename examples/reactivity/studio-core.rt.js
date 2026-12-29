import { memo, effect, Changes } from "./reactivity.js";

// Plain extensible data objects. The optional keys are ordinary properties.
const shared: any = {};
const paper: any = { accent: "Plum" };
const project: any = { brand: "Sea", phone: shared, print: shared };

function ink(style: any): string {
  if (!Object.hasOwn(style, "accent")) return project.brand;
  return style.accent === undefined ? "Off" : style.accent;
}
@memo const phoneInk = ink(project.phone);
@memo const printInk = ink(project.print);
const stopPhone = effect(() => phoneInk, host.paintPhone);
const stopPrint = effect(() => printInk, host.paintPrint);
