import { createCraft } from '../../domain/matter/craft.ts';
import { fulfil, type Order } from './orders.ts';
import { memoryOf, pack } from './parcel.ts';

const craft = createCraft(Math.random);

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  const parcel = pack(fulfil(craft, data));
  postMessage(parcel, { transfer: memoryOf(parcel) });
});
