import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CityRemito } from '@/types';
import RemitoCard from '../RemitoCard';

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
    const header = screen.getByRole('button');
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(header).toHaveTextContent('AMBA');
    expect(header).toHaveTextContent(new Date(remito.created_at).toLocaleDateString('es-AR'));
    expect(header).toHaveTextContent('Cajas: MEN-3');
    expect(header).toHaveTextContent('1 juegos');
    expect(screen.queryByText('00012 · Catan · Ana Paz')).not.toBeInTheDocument();
  });

  it('expands to list each box and its games', () => {
    renderCard(remito);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Caja MEN-3')).toBeInTheDocument();
    expect(screen.getByText('00012 · Catan · Ana Paz')).toBeInTheDocument();
  });

  it('labels a box without destination code with its number only', () => {
    renderCard({ ...remito, boxes: [{ ...remito.boxes[0], destination_code: null }] });
    expect(screen.getByRole('button')).toHaveTextContent('Cajas: 3');
  });

  it('shows the missing count in the collapsed header', () => {
    renderCard(remito);
    expect(screen.getByRole('button')).toHaveTextContent('2 sin comprobante');
  });

  it('lists who is missing a receipt and how many are under review when expanded', () => {
    renderCard(remito);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Faltan comprobantes (2)')).toBeInTheDocument();
    expect(screen.getByText('Eva Sol')).toBeInTheDocument();
    expect(screen.getByText('Leo Paz')).toBeInTheDocument();
    expect(screen.getByText('1 en revisión')).toBeInTheDocument();
  });

  it('shows neither block nor header count when nothing is missing or under review', () => {
    renderCard({ ...remito, missing_receipts: [], missing_count: 0, under_review_count: 0 });
    expect(screen.getByRole('button')).not.toHaveTextContent('sin comprobante');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByText(/Faltan comprobantes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/en revisión/)).not.toBeInTheDocument();
  });
});
