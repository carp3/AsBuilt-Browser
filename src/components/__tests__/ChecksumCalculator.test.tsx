import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ChecksumCalculator } from '../ChecksumCalculator';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('ChecksumCalculator', () => {
  it('calculates a checksum for a standard two-digit address', () => {
    render(<ChecksumCalculator />);

    type('Module ID (Required)', '726-02-01');
    type('Code 1 (Required)', '1E1E');
    type('Code 2 (Optional)', '0000');
    type('Code 3 (Optional)', '0000');

    fireEvent.click(screen.getByText('Calculate'));

    expect(screen.getByText('726-02-01 : [1E1E] [0000] [006C]')).toBeInTheDocument();
  });

  it('reads block numbers as hex', () => {
    render(<ChecksumCalculator />);

    // Real block 716-10-01 carries F01E; reading "10" as decimal would give F018.
    type('Module ID (Required)', '716-10-01');
    type('Code 1 (Required)', 'F000');

    fireEvent.click(screen.getByText('Calculate'));

    expect(screen.getByText('716-10-01 : [F01E] [] []')).toBeInTheDocument();
  });

  it('accepts hex letters in block numbers', () => {
    render(<ChecksumCalculator />);

    type('Module ID (Required)', '7D0-0A-0B');
    type('Code 1 (Required)', '0000');

    expect(screen.getByText('Calculate')).toBeEnabled();
    fireEvent.click(screen.getByText('Calculate'));

    // 0x07 + 0xD0 + 0x0A + 0x0B + 0x00 = 0xEC
    expect(screen.getByText('7D0-0A-0B : [00EC] [] []')).toBeInTheDocument();
  });

  it('does not accept block numbers longer than two digits', () => {
    render(<ChecksumCalculator />);

    type('Module ID (Required)', '726-101-01');

    expect(screen.getByLabelText('Module ID (Required)')).toHaveValue('');
    expect(screen.getByText('Calculate')).toBeDisabled();
  });

  it('flags an incomplete module ID', () => {
    render(<ChecksumCalculator />);

    type('Module ID (Required)', '726-0');
    type('Code 1 (Required)', '1E1E');

    expect(screen.getByText('Calculate')).toBeDisabled();
    expect(
      screen.getByText('Format: HHH-BB-BB (address and block numbers, all hex)')
    ).toBeInTheDocument();
  });

  it('flags a short code that is not the last one', () => {
    render(<ChecksumCalculator />);

    type('Module ID (Required)', '726-02-01');
    type('Code 1 (Required)', '1E');
    type('Code 2 (Optional)', '0000');

    expect(screen.getByText('Code 1 must be 4 characters')).toBeInTheDocument();
    expect(screen.getByText('Calculate')).toBeDisabled();
  });
});
