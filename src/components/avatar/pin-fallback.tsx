// Pin Fallback outside a map (DESIGN §6). On the maps it is the `overlay-you` circle layer.
export const PinFallback = () => <span aria-hidden="true" className="inline-block h-6 w-6 rounded-full bg-accent ring-[3px] ring-white" />;
