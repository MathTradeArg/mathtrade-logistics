import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CityRemito } from '@/types';
import { downloadRemitoFile } from '@/hooks/city/cityApi';
import { downloadBlob } from '@/utils/file';
import RemitoCard from '../RemitoCard';

jest.mock('@/hooks/city/cityApi');
jest.mock('@/utils/file', () => ({ ...jest.requireActual('@/utils/file'), downloadBlob: jest.fn() }));

const mockedDownload = downloadRemitoFile as jest.MockedFunction<typeof downloadRemitoFile>;
const mockedSave = downloadBlob as jest.MockedFunction<typeof downloadBlob>;

beforeEach(() => {
  jest.clearAllMocks();
});

const remito: CityRemito = {
  id: 11,
  created_at: '2026-11-28T15:00:00Z',
  boxes: [
    {
      id: 70,
      number: 3,
      destination_code: 'MEN',
      games: [{ trade_code: 12, title: 'Catan', receptor_first_name: 'Ana', receptor_last_name: 'Paz' }],
    },
  ],
  missing_receipts: [
    { first_name: 'Eva', last_name: 'Sol' },
    { first_name: 'Leo', last_name: 'Paz' },
  ],
  missing_count: 2,
  under_review_count: 1,
};

const renderCard = (value: CityRemito) =>
  render(
    <ul>
      <RemitoCard remito={value} />
    </ul>,
  );

describe('RemitoCard', () => {
  it('shows AMBA, the date and the summary, collapsed by default', () => {
    renderCard(remito);
    const header = screen.getByRole('button', { name: /AMBA/ });
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(header).toHaveTextContent('AMBA');
    expect(header).toHaveTextContent(new Date(remito.created_at).toLocaleDateString('es-AR'));
    expect(header).toHaveTextContent('Cajas: MEN-3');
    expect(header).toHaveTextContent('1 juegos');
    expect(screen.queryByText('00012 · Catan · Ana Paz')).not.toBeInTheDocument();
  });

  it('hints that the card expands: Ver juegos closed, Ocultar juegos open', () => {
    renderCard(remito);
    const header = screen.getByRole('button', { name: /AMBA/ });
    expect(header).toHaveTextContent('Ver juegos');
    expect(header).not.toHaveTextContent('Ocultar juegos');
    fireEvent.click(header);
    expect(header).toHaveTextContent('Ocultar juegos');
    expect(header).not.toHaveTextContent('Ver juegos');
  });

  it('expands to list each box and its games', () => {
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: /AMBA/ }));
    expect(screen.getByRole('button', { name: /AMBA/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Caja MEN-3')).toBeInTheDocument();
    expect(screen.getByText('00012 · Catan · Ana Paz')).toBeInTheDocument();
  });

  it('labels a box without destination code with its number only', () => {
    renderCard({ ...remito, boxes: [{ ...remito.boxes[0], destination_code: null }] });
    expect(screen.getByRole('button', { name: /AMBA/ })).toHaveTextContent('Cajas: 3');
  });

  it('shows the missing count in the collapsed header', () => {
    renderCard(remito);
    expect(screen.getByRole('button', { name: /AMBA/ })).toHaveTextContent('2 sin comprobante');
  });

  it('lists who is missing a receipt and how many are under review when expanded', () => {
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: /AMBA/ }));
    expect(screen.getByText('Faltan comprobantes (2)')).toBeInTheDocument();
    expect(screen.getByText('Eva Sol')).toBeInTheDocument();
    expect(screen.getByText('Leo Paz')).toBeInTheDocument();
    expect(screen.getByText('1 en revisión')).toBeInTheDocument();
  });

  it('shows neither block nor header count when nothing is missing or under review', () => {
    renderCard({ ...remito, missing_receipts: [], missing_count: 0, under_review_count: 0 });
    expect(screen.getByRole('button', { name: /AMBA/ })).not.toHaveTextContent('sin comprobante');
    fireEvent.click(screen.getByRole('button', { name: /AMBA/ }));
    expect(screen.queryByText(/Faltan comprobantes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/en revisión/)).not.toBeInTheDocument();
  });

  it.each([
    ['application/pdf', 'remito-11.pdf'],
    ['image/png', 'remito-11.png'],
    ['image/jpeg', 'remito-11.jpg'],
    ['', 'remito-11'],
  ])('downloads the file of a %s remito as %s', async (type, fileName) => {
    const blob = new Blob(['x'], { type });
    mockedDownload.mockResolvedValue(blob);
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: 'Ver remito' }));
    await waitFor(() => expect(mockedSave).toHaveBeenCalledWith(blob, fileName));
    expect(mockedDownload).toHaveBeenCalledWith(11, {});
  });

  it('passes the city view params to the download', async () => {
    mockedDownload.mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
    render(
      <ul>
        <RemitoCard remito={remito} viewParams={{ as_location: 5 }} />
      </ul>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ver remito' }));
    await waitFor(() => expect(mockedDownload).toHaveBeenCalledWith(11, { as_location: 5 }));
  });

  it('disables the button with Abriendo... while downloading', async () => {
    let finish: (blob: Blob) => void = () => {};
    mockedDownload.mockReturnValue(new Promise<Blob>((resolve) => { finish = resolve; }));
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: 'Ver remito' }));
    const busy = await screen.findByRole('button', { name: 'Abriendo...' });
    expect(busy).toBeDisabled();
    await act(async () => finish(new Blob(['x'], { type: 'image/png' })));
    expect(screen.getByRole('button', { name: 'Ver remito' })).toBeEnabled();
  });

  it('shows an error and re-enables the button when the download fails', async () => {
    mockedDownload.mockRejectedValue(new Error('boom'));
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: 'Ver remito' }));
    expect(await screen.findByText('No se pudo abrir el remito.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver remito' })).toBeEnabled();
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it('does not toggle the card when the file button is clicked', async () => {
    mockedDownload.mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
    renderCard(remito);
    fireEvent.click(screen.getByRole('button', { name: 'Ver remito' }));
    await waitFor(() => expect(mockedSave).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: /AMBA/ })).toHaveAttribute('aria-expanded', 'false');
  });
});
