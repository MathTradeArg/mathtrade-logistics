"use client";

import { EVENT_LOCATION_ID } from '@/constants/event';
import { boxLabel } from '@/hooks/boxes/boxGrouping';
import { StaffError } from '@/components/staff';
import type { CityViewParams } from '@/hooks/boxes/boxApi';
import { downloadRemitoFile } from '@/hooks/city/cityApi';
import type { CityRemito, CityRemitoBox } from '@/types';
import { downloadBlob, remitoFileName } from '@/utils/file';
import { formatTradeCode } from '@/utils/tradeCode';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

const labelOf = (box: CityRemitoBox) =>
  boxLabel({ number: box.number, origin: EVENT_LOCATION_ID, destination_code: box.destination_code });

const renderBox = (box: CityRemitoBox) => (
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
);

export default function RemitoCard({ remito, viewParams = {} }: { remito: CityRemito; viewParams?: CityViewParams }) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const gameCount = remito.boxes.reduce((total, box) => total + box.games.length, 0);
  const openFile = async () => {
    setDownloading(true);
    setFileError(null);
    try {
      const blob = await downloadRemitoFile(remito.id, viewParams);
      downloadBlob(blob, remitoFileName(remito.id, blob.type));
    } catch {
      setFileError('No se pudo abrir el remito.');
    } finally {
      setDownloading(false);
    }
  };
  return (
    <li className="staff-card p-4">
      <button type="button" onClick={() => setOpen((prev) => !prev)} aria-expanded={open} className="w-full text-left">
        <p className="text-body-lg font-semibold text-gray-900">
          AMBA · Remito · {new Date(remito.created_at).toLocaleDateString('es-AR')}
        </p>
        <p className="text-body text-gray-700">
          Cajas: {remito.boxes.map(labelOf).join(', ') || '—'} · {gameCount} juegos
        </p>
        {remito.missing_count > 0 && (
          <p className="text-body text-gray-700">{remito.missing_count} sin comprobante</p>
        )}
        <p className="mt-1 flex items-center gap-1 text-body text-gray-700">
          <span>{open ? 'Ocultar juegos' : 'Ver juegos'}</span>
          <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />
        </p>
      </button>
      <button type="button" onClick={openFile} disabled={downloading} className="staff-btn staff-btn-outline mt-3">
        {downloading ? 'Abriendo...' : 'Ver remito'}
      </button>
      {fileError && <StaffError>{fileError}</StaffError>}
      {open && (
        <div className="mt-3 flex flex-col gap-3 border-t border-stroke pt-3">
          {remito.missing_count > 0 && (
            <div>
              <p className="text-body font-semibold text-gray-900">Faltan comprobantes ({remito.missing_count})</p>
              <ul className="mt-1 text-body text-gray-700">
                {remito.missing_receipts.map((person, index) => (
                  <li key={`${person.last_name}-${person.first_name}-${index}`}>
                    {person.first_name} {person.last_name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {remito.under_review_count > 0 && (
            <p className="text-body text-gray-700">{remito.under_review_count} en revisión</p>
          )}
          {remito.boxes.map(renderBox)}
        </div>
      )}
    </li>
  );
}
