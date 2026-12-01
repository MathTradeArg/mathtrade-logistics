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
});
