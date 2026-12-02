"use client";

import FullScreenImageModal from '@/components/common/FullScreenImageModal';
import { LoadingSpinner } from '@/components/common/ui';
import NoCity from '@/components/city/NoCity';
import ReadOnlyBadge from '@/components/city/ReadOnlyBadge';
import ReferrerOnly from '@/components/city/ReferrerOnly';
import RemitoCard from '@/components/city/RemitoCard';
import { apiErrorMessage } from '@/components/city/errors';
import { GameRow, StaffEmpty, StaffError, StaffPage, StaffSegmented } from '@/components/staff';
import { useCityView } from '@/contexts/CityViewContext';
import { listItems } from '@/hooks/boxes/boxApi';
import { boxLabel } from '@/hooks/boxes/boxGrouping';
import { listRemitos, listTrackings } from '@/hooks/city/cityApi';
import { EVENT_SHEETS, useXlsxExport } from '@/hooks/useXlsxExport';
import type { CityRemito, Item, Tracking } from '@/types';
import { EVENT_LOCATION_ID } from '@/constants/event';
import { formatMoney, formatTradeCode, itemBoxLabel, itemShippingCost, trackingUnits } from '@/utils/tradeCode';
import { ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type Tab = 'boxes' | 'items';

const TABS: { id: Tab; label: string }[] = [
  { id: 'boxes', label: 'Cajas' },
  { id: 'items', label: 'Ejemplares' },
];

const receiverName = (item: Item) =>
  `${item.receptor_first_name || '—'} ${item.receptor_last_name || ''}`.trim();

/** Who sent the game (the giver). */
const giverName = (item: Item) =>
  `${item.first_name || '—'} ${item.last_name || ''}`.trim();

function TrackingCard({ tracking, onOpenImage }: { tracking: Tracking; onOpenImage: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const origin = tracking.boxes.find((box) => box.origin_name)?.origin_name || '—';
  const count = tracking.item_count;
  const totalUnits = trackingUnits(tracking.boxes);
  return (
    <li className="staff-card p-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="min-w-0 flex-1 text-left"
        >
          <p className="text-body-lg font-semibold text-gray-900">{origin} · {tracking.tracking_code}</p>
          <p className="text-body text-gray-700">
            Cajas: {tracking.boxes.map((box) => boxLabel(box)).join(', ') || '—'} · {count} juegos
          </p>
          <p className="text-body text-gray-700">
            {formatMoney(tracking.price)} en total · {totalUnits} unidades de tamaño
          </p>
          <p className="mt-1 flex items-center gap-1 text-body text-gray-700">
            <span>{open ? 'Ocultar juegos' : 'Ver juegos'}</span>
            <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />
          </p>
        </button>
        {tracking.image && (
          <button
            type="button"
            onClick={() => onOpenImage(tracking.image as string)}
            aria-label="Ver comprobante"
            className="shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tracking.image} alt="Comprobante" className="h-16 w-16 rounded-md object-cover" />
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 flex flex-col gap-3 border-t border-stroke pt-3">
          {tracking.boxes.map((box) => (
            <div key={box.id}>
              <p className="text-body font-semibold text-gray-900">Caja {boxLabel(box)}</p>
              {box.comment && <p className="text-body text-gray-600">{box.comment}</p>}
              <ul className="mt-1 text-body text-gray-700">
                {box.math_items.map((item) => (
                  <li key={item.id}>
                    {formatTradeCode(item.assigned_trade_code)} · {item.title} · De {giverName(item)} → {receiverName(item)} ·{' '}
                    {itemShippingCost(tracking.price, item.size_units, totalUnits)}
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

/** `cobro_<city>`, the same slug the backend puts in its file name. */
const cobroFilePrefix = (cityName: string) =>
  `cobro_${
    cityName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'ciudad'
  }`;

/** The download of what each participant of the city pays
 *  (`logistics/export/cobro/`). The backend scopes a referrer to their city;
 *  an admin asks for the city they are viewing with `as_location`. A
 *  component of its own so the hook isn't called after the early returns. */
function CobroButton({ cityName, asLocation }: { cityName: string; asLocation?: number }) {
  const query = useMemo(() => (asLocation != null ? { as_location: asLocation } : undefined), [asLocation]);
  const { download, isLoading, error, lastDownloadedAt } = useXlsxExport(
    EVENT_SHEETS.cobro.endpoint,
    cobroFilePrefix(cityName),
    query,
  );
  return (
    <div className="mt-3">
      <button
        type="button"
        className="staff-btn staff-btn-outline"
        disabled={isLoading}
        onClick={() => download()}
      >
        {isLoading ? 'Armando la planilla...' : 'Descargar cobro'}
      </button>
      <p className="mt-1 text-body text-gray-500">
        Lo que tiene que pagar cada participante de{' '}
        {asLocation != null ? 'la ciudad que estás viendo' : 'tu ciudad'} por sus envíos recibidos.
      </p>
      {error && <StaffError>{error}</StaffError>}
      {lastDownloadedAt && <p className="mt-2 text-body text-gray-500">Descargada.</p>}
    </div>
  );
}

/** Recibidas: what other cities ship to this one. Read-only; the referrer
 *  (and the admin, as a referrer) only. */
export default function CityReceivedPage() {
  const { cityId, cityName, isAdmin, kind, params } = useCityView();
  const asLocation = params.as_location;
  const mathtrade = params.mathtrade;
  const remitoViewParams = { as_location: asLocation, mathtrade };
  const isReferrer = kind === 'referrer';
  const [tab, setTab] = useState<Tab>('boxes');
  const [trackings, setTrackings] = useState<Tracking[]>([]);
  const [remitos, setRemitos] = useState<CityRemito[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [originFilter, setOriginFilter] = useState('');
  const [viaMeeting, setViaMeeting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (cityId === null || !isReferrer) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    const view = { as_location: asLocation, mathtrade };
    const load =
      tab === 'boxes'
        ? Promise.allSettled([listTrackings({ destination: cityId, ...view }), listRemitos(view)]).then(
            ([trackingResult, remitoResult]) => {
              if (cancelled) return;
              setTrackings(trackingResult.status === 'fulfilled' ? trackingResult.value : []);
              setRemitos(remitoResult.status === 'fulfilled' ? remitoResult.value : []);
              if (trackingResult.status === 'rejected') {
                setError(apiErrorMessage(trackingResult.reason, 'No se pudieron cargar las recibidas.'));
              } else if (remitoResult.status === 'rejected') {
                setError('No se pudieron cargar los remitos de AMBA.');
              }
            },
          )
        : listItems({ destination: cityId, ...view }).then((rows) => !cancelled && setItems(rows));
    load
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, 'No se pudieron cargar las recibidas.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cityId, isReferrer, tab, asLocation, mathtrade]);

  const origins = useMemo(() => {
    const byId = new Map<number, string>();
    items.forEach((item) => {
      if (item.origin_location != null) byId.set(item.origin_location, item.origin_location_name ?? `${item.origin_location}`);
    });
    return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [items]);

  const visibleItems = useMemo(
    () => items.filter((item) =>
      (!originFilter || `${item.origin_location}` === originFilter) && (!viaMeeting || item.via_meeting)),
    [items, originFilter, viaMeeting],
  );

  if (cityId === null) return <NoCity />;
  if (!isReferrer) return <ReferrerOnly message="Solo el referente de la ciudad ve lo que recibe." />;

  return (
    <StaffPage>
      <ReadOnlyBadge />
      <StaffSegmented value={tab} options={TABS} onChange={setTab} />
      {isLoading && <LoadingSpinner message="Cargando..." />}
      {error && <StaffError>{error}</StaffError>}

      {tab === 'boxes' && (
        <>
          {/* An admin gets the city they are viewing; every city is in /more.
              The backend only builds the active edition, so no button on a past one. */}
          {mathtrade == null && <CobroButton cityName={cityName} asLocation={isAdmin ? cityId : undefined} />}
          {!isLoading && !error && remitos.length === 0 && trackings.length === 0 && (
            <StaffEmpty>Todavía no hay envíos hacia tu ciudad.</StaffEmpty>
          )}
          {(remitos.length > 0 || trackings.length > 0) && (
            <ul className="mt-4 flex flex-col gap-3">
              {remitos.map((remito) => (
                <RemitoCard key={`remito-${remito.id}`} remito={remito} viewParams={remitoViewParams} />
              ))}
              {trackings.map((tracking) => (
                <TrackingCard key={tracking.id} tracking={tracking} onOpenImage={setImageUrl} />
              ))}
            </ul>
          )}
        </>
      )}

      {tab === 'items' && (
        <>
          <div className="mt-4 flex flex-col gap-3">
            <select
              aria-label="Origen"
              value={originFilter}
              onChange={(event) => setOriginFilter(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-stroke bg-white px-3 text-body-lg text-gray-900"
            >
              <option value="">Todos los orígenes</option>
              {origins.map((origin) => (
                <option key={origin.id} value={origin.id}>
                  {origin.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-3 text-body font-semibold text-gray-700">
              <input
                type="checkbox"
                checked={viaMeeting}
                onChange={(event) => setViaMeeting(event.target.checked)}
                className="h-5 w-5"
              />
              Solo los que pasan por el encuentro
            </label>
          </div>
          {!isLoading && !error && visibleItems.length === 0 && (
            <StaffEmpty>{items.length === 0 ? 'Todavía no hay ejemplares hacia tu ciudad.' : 'Sin resultados.'}</StaffEmpty>
          )}
          {visibleItems.length > 0 && (
            <>
              <p className="mt-4 text-body text-gray-500">{visibleItems.length} ejemplares</p>
              <ul className="mt-3 flex flex-col gap-3">
                {visibleItems.map((item) => (
                  <li key={item.id}>
                    <GameRow
                      title={`${formatTradeCode(item.assigned_trade_code)} · ${item.title}`}
                      subtitle={`${receiverName(item)} · de ${item.origin_location_name ?? '—'}${
                        item.via_meeting && cityId !== 1 ? ' (AMBA)' : ''
                      } · Caja ${itemBoxLabel({
                        ...item,
                        // Via the meeting the box was packed at the event (AMBA); otherwise in the giver's city.
                        box_origin: item.via_meeting ? EVENT_LOCATION_ID : item.origin_location,
                      })} · De: ${giverName(item)}`}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <FullScreenImageModal imageUrl={imageUrl} onClose={() => setImageUrl(null)} />
    </StaffPage>
  );
}
