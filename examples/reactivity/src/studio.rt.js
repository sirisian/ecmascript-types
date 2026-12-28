import { memo, effect, Changes } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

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
const historySession = Changes.observe(project, host.keepGroup); // editor owns this subscription

const Studio = () => @jsx {
  <panel>
    <preview name="Phone" ink={phoneInk} />
    <preview name="Print" ink={printInk} />
    <button text="Disable phone" click={() => { project.phone.accent = undefined; }} />
    <button text="Inherit" click={() => { delete project.phone.accent; }} />
    <button text="Unlink print" click={() => { project.print = paper; }} />
  </panel>;
};
