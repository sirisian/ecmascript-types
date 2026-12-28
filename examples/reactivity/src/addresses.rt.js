import { memo, effect } from "./reactivity.js";
import jsx from "./jsx.js" with { preprocessor: "true" };

const shipping = { zip: "02139" };
const billing = { zip: "02139" };
let useShipping: boolean = true;

@memo const address = useShipping ? shipping : billing;
@memo const valid = /^[0-9]{5}$/.test(address.zip);
function updateZip(zip: string) { address.zip = zip; }
const stop = effect(() => valid, host.enableContinue);

const AddressForm = () => @jsx {
  <panel>
    <input value={address.zip} change={updateZip} />
    <button enabled={valid} text="Continue" />
  </panel>;
};
