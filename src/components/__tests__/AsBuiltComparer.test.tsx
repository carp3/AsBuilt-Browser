import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AsBuiltComparer } from '../AsBuiltComparer';
import { asBuiltXml } from '../../test/fixtures';

const file = (xml: string, name: string) => new File([xml], name, { type: 'text/xml' });

const car1 = file(
  asBuiltXml({
    vin: 'TEST123',
    partNumber: 'JX7T-14G371-AE',
    blocks: [{ label: '7D0-01-01', codes: ['8A6A', '0592', '50B4'] }],
  }),
  'car1.ab'
);
const car2 = file(
  asBuiltXml({
    vin: 'TEST456',
    partNumber: 'JX7T-14G371-BE',
    blocks: [{ label: '7D0-01-01', codes: ['8A6A', '0592', '50B5'] }],
  }),
  'car2.ab'
);

async function loadFiles(file1: File, file2: File) {
  fireEvent.change(screen.getByLabelText('Select Car 1'), { target: { files: [file1] } });
  fireEvent.change(screen.getByLabelText('Select Car 2'), { target: { files: [file2] } });
  await waitFor(() => expect(screen.getByText('Compare Files')).toBeEnabled());
}

describe('AsBuiltComparer', () => {
  it('renders file upload buttons and a disabled compare button', () => {
    render(<AsBuiltComparer />);
    expect(screen.getByText('Select Car 1')).toBeInTheDocument();
    expect(screen.getByText('Select Car 2')).toBeInTheDocument();
    expect(screen.getByText('Compare Files')).toBeDisabled();
  });

  it('compares files and shows VINs, differences and part numbers', async () => {
    render(<AsBuiltComparer />);
    await loadFiles(car1, car2);
    fireEvent.click(screen.getByText('Compare Files'));

    expect(await screen.findByText('Car 1 VIN: TEST123')).toBeInTheDocument();
    expect(screen.getByText('Car 2 VIN: TEST456')).toBeInTheDocument();
    expect(screen.getByText(/APIM.*1 differences/)).toBeInTheDocument();
    expect(screen.getByTestId('part-numbers-7D0')).toHaveTextContent(
      'JX7T-14G371-AE / JX7T-14G371-BE'
    );
    expect(screen.getByText('Node Differences')).toBeInTheDocument();
  });

  it('marks identical files as identical', async () => {
    render(<AsBuiltComparer />);
    await loadFiles(car1, file(asBuiltXml({ vin: 'TEST456' }), 'same.ab'));
    fireEvent.click(screen.getByText('Compare Files'));

    expect(await screen.findByText('Identical')).toBeInTheDocument();
    expect(screen.queryByText('Node Differences')).not.toBeInTheDocument();
  });

  it('clears the results when a new file is selected', async () => {
    render(<AsBuiltComparer />);
    await loadFiles(car1, car2);
    fireEvent.click(screen.getByText('Compare Files'));
    await screen.findByText('Car 1 VIN: TEST123');

    fireEvent.change(screen.getByLabelText('Select Car 2'), { target: { files: [car1] } });
    await waitFor(() => expect(screen.queryByText('Car 1 VIN: TEST123')).not.toBeInTheDocument());
  });

  it('shows an error for a file that is not an AsBuilt file', async () => {
    render(<AsBuiltComparer />);
    fireEvent.change(screen.getByLabelText('Select Car 1'), {
      target: { files: [file('invalid xml content', 'invalid.ab')] },
    });
    expect(await screen.findByText(/Error parsing file 1/)).toBeInTheDocument();
  });
});
