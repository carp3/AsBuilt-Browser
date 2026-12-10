import React, { useState } from 'react';
import { Box, Paper, Typography, TextField, Button, Grid } from '@mui/material';
import { computeChecksum, MODULE_ID_PATTERN, validateCodes } from '../lib/checksum';

// Accepts a Module ID while it is being typed: "7", "7D0-", "7D0-0A-0", ...
const PARTIAL_MODULE_ID =
  /^([0-9A-F]{0,3}|[0-9A-F]{3}-[0-9A-F]{0,2}|[0-9A-F]{3}-[0-9A-F]{2}-[0-9A-F]{0,2})$/;
const PARTIAL_CODE = /^[0-9A-F]{0,4}$/;

export const ChecksumCalculator: React.FC = () => {
  const [moduleId, setModuleId] = useState('');
  const [codes, setCodes] = useState(['', '', '']);
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);

  const moduleIdValid = MODULE_ID_PATTERN.test(moduleId);
  const codesError = validateCodes(codes);

  const handleModuleIdChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.toUpperCase();
    if (PARTIAL_MODULE_ID.test(value)) {
      setModuleId(value);
      setResult(null);
    }
  };

  const handleCodeChange = (index: number) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.toUpperCase();
    if (PARTIAL_CODE.test(value)) {
      setCodes(prev => prev.map((code, i) => (i === index ? value : code)));
      setResult(null);
    }
  };

  const calculateChecksum = () => {
    const outcome = computeChecksum(moduleId, codes);
    setResult(
      'error' in outcome
        ? { text: outcome.error, ok: false }
        : { text: outcome.formatted, ok: true }
    );
  };

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h5" gutterBottom>
          Checksum Calculator
        </Typography>
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Module ID (Required)"
              value={moduleId}
              onChange={handleModuleIdChange}
              error={moduleId.length > 0 && !moduleIdValid}
              helperText={
                moduleId.length > 0 && !moduleIdValid
                  ? 'Format: HHH-BB-BB (address and block numbers, all hex)'
                  : ''
              }
              placeholder="HHH-BB-BB"
              inputProps={{ maxLength: 9 }}
            />
          </Grid>
          {codes.map((code, index) => (
            <Grid item xs={12} sm={4} key={index}>
              <TextField
                fullWidth
                label={`Code ${index + 1} (${index === 0 ? 'Required' : 'Optional'})`}
                value={code}
                onChange={handleCodeChange(index)}
                inputProps={{ maxLength: 4 }}
              />
            </Grid>
          ))}
        </Grid>
        {codes.some(code => code !== '') && codesError && (
          <Typography color="error" variant="body2" sx={{ mb: 2 }}>
            {codesError}
          </Typography>
        )}
        <Button
          variant="contained"
          onClick={calculateChecksum}
          disabled={!moduleIdValid || codesError !== null}
        >
          Calculate
        </Button>
        {result && (
          <>
            {result.ok && (
              <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>
                Code data with the correct checksum:
              </Typography>
            )}
            <Typography
              variant="h6"
              color={result.ok ? 'inherit' : 'error'}
              sx={{ fontFamily: 'monospace', mt: result.ok ? 0 : 2 }}
            >
              {result.text}
            </Typography>
          </>
        )}
      </Paper>
    </Box>
  );
};
