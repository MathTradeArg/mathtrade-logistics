"use client";

import { EVENT_LOCATION_ID } from '@/constants/event';
import { boxLabel } from '@/hooks/boxes/boxGrouping';
import type { CityRemito, CityRemitoBox } from '@/types';
import { formatTradeCode } from '@/utils/tradeCode';
import { useState } from 'react';

const labelOf = (box: CityRemitoBox) =>
  boxLabel({ number: box.number, origin: EVENT_LOCATION_ID, destination_code: box.destination_code });

export default function RemitoCard({ remito }: { remito: CityRemito }) {
  const [open, setOpen] = useState(false);
  const gameCount = remito.boxes.reduce((total, box) => total + box.games.length, 0);
  return (
    <li className="staff-card p-4">
      <button type="button" onClick={() => setOpen((prev) => !prev)} aria-expanded={open} className="w-full text-left">
        <p className="text-body-lg font-semibold text-gray-900">
          AMBA · Remito · {new Date(remito.created_at).toLocaleDateString('es-AR')}
        </p>
        <p className="text-body text-gray-700">
          Cajas: {remito.boxes.map(labelOf).join(', ') || '—'} · {gameCount} juegos
        </p>
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-3 border-t border-stroke pt-3">
          {remito.boxes.map((box) => (
            <div key={box.id}>
              <p className="text-body font-semibold text-gray-900">Caja {labelOf(box)}</p>
              <ul className="mt-1 text-body text-gray-700">
                {box.games.map((game, index) => (
                  <li key={`${box.id}-${game.trade_code}-${index}`}>
                    {formatTradeCode(game.trade_code)} · {game.title} · {game.receptor_first_name} {game.receptor_last_name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
