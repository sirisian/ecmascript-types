import { memo, effect, Changes } from "./reactivity.js";

let quantity: number = 2;
let unit: number = 500;
@memo const subtotal = quantity * unit;
@memo const discount = subtotal >= 1500 ? 300 : 0;
@memo const due = subtotal - discount;
const stop = effect(() => due, host.showTotal);

function bundle(count: number, price: number) {
  Changes.group(() => {
    quantity = count;
    host.preview(due);
    Changes.group(() => { unit = price; });
  });
}
