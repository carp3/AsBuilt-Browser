import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { parseAsBuilt, getVin, readFileText } from '../lib/asbuilt';
import { compareAsBuilt } from '../lib/compare';
import { getFCodeDescription } from '../constants/moduleMapping';
import { BlockComparison, ComparisonReport, ParsedAsBuilt } from '../types';

interface LoadedFile {
  name: string;
  vin: string;
  data: ParsedAsBuilt;
}

const CODE_COLUMNS = 3;

const CodeCell: React.FC<{
  code: string | null;
  diffs: number[];
  status: BlockComparison['status'];
}> = ({ code, diffs, status }) => {
  const missing = status === 'only1' || status === 'only2';
  const identical = !missing && diffs.length === 0 && !!code;
  return (
    <TableCell
      sx={{
        fontFamily: 'monospace',
        backgroundColor: missing ? 'warning.dark' : identical ? 'success.light' : 'transparent',
        color: missing ? 'warning.contrastText' : identical ? 'success.contrastText' : 'inherit',
      }}
    >
      {code === null
        ? 'N/A'
        : code.split('').map((char, index) => (
            <Box
              key={index}
              component="span"
              sx={
                diffs.includes(index)
                  ? { backgroundColor: 'error.light', color: 'error.contrastText' }
                  : undefined
              }
            >
              {char}
            </Box>
          ))}
    </TableCell>
  );
};

export const AsBuiltComparer: React.FC = () => {
  const [files, setFiles] = useState<[LoadedFile | null, LoadedFile | null]>([null, null]);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ComparisonReport | null>(null);

  const handleFileUpload = (index: 0 | 1) => async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Reset so that choosing the same file again still fires onChange.
    input.value = '';
    if (!file) return;

    // Any earlier comparison no longer matches the selected files.
    setReport(null);
    try {
      const data = parseAsBuilt(await readFileText(file));
      const loaded: LoadedFile = { name: file.name, vin: getVin(data.AS_BUILT_DATA.VEHICLE), data };
      setFiles(prev => (index === 0 ? [loaded, prev[1]] : [prev[0], loaded]));
      setError(null);
    } catch (err) {
      setFiles(prev => (index === 0 ? [null, prev[1]] : [prev[0], null]));
      setError(
        `Error parsing file ${index + 1}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const compareFiles = () => {
    const [file1, file2] = files;
    if (!file1 || !file2) return;
    try {
      setReport(compareAsBuilt(file1.data, file2.data));
      setError(null);
    } catch (err) {
      setError(`Error comparing files: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            {([0, 1] as const).map(index => (
              <Box
                key={index}
                sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
              >
                <Button variant="contained" component="label" sx={{ minWidth: 200 }}>
                  Select Car {index + 1}
                  <input type="file" hidden accept=".ab" onChange={handleFileUpload(index)} />
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  {files[index]?.name ?? 'No file selected'}
                </Typography>
              </Box>
            ))}
          </Box>
          <Button variant="contained" onClick={compareFiles} disabled={!files[0] || !files[1]}>
            Compare Files
          </Button>
          {error && (
            <Typography color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          )}
        </Box>
      </Paper>

      {report && (
        <div>
          <Box
            sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="h6">Car 1 VIN: {report.vin1}</Typography>
            <Typography variant="h6">Car 2 VIN: {report.vin2}</Typography>
          </Box>
          <Typography variant="h5" component="h2" gutterBottom>
            Comparison Results
          </Typography>

          {report.modules.map(module => {
            const partNumbersMatch = module.partNumber1 === module.partNumber2;
            return (
              <Accordion key={module.id}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography>
                    {module.name} - {module.blocks.length} blocks{' '}
                    {module.differenceCount === 0 ? (
                      <Box component="span" sx={{ color: 'success.main', fontWeight: 'bold' }}>
                        Identical
                      </Box>
                    ) : (
                      `(${module.differenceCount} differences)`
                    )}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {(module.partNumber1 || module.partNumber2) && (
                    <Typography variant="subtitle1" sx={{ mb: 2 }}>
                      Part Numbers:{' '}
                      <Box
                        component="span"
                        data-testid={`part-numbers-${module.id}`}
                        sx={{
                          color: partNumbersMatch ? 'success.main' : 'inherit',
                          fontWeight: partNumbersMatch ? 'bold' : 'normal',
                        }}
                      >
                        {module.partNumber1 ?? 'N/A'} / {module.partNumber2 ?? 'N/A'}
                      </Box>
                    </Typography>
                  )}
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Block ID</TableCell>
                        {Array.from({ length: CODE_COLUMNS }, (_, i) => (
                          <TableCell key={i} colSpan={2}>
                            Code {i + 1}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell />
                        {Array.from({ length: CODE_COLUMNS }, (_, i) => (
                          <React.Fragment key={i}>
                            <TableCell>Car 1</TableCell>
                            <TableCell>Car 2</TableCell>
                          </React.Fragment>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {module.blocks.map(block => (
                        <TableRow key={block.label}>
                          <TableCell>{block.label}</TableCell>
                          {Array.from({ length: CODE_COLUMNS }, (_, i) => {
                            const diffs = block.diffs[i] ?? [];
                            const code1 = block.codes1 ? (block.codes1[i] ?? '') : null;
                            const code2 = block.codes2 ? (block.codes2[i] ?? '') : null;
                            return (
                              <React.Fragment key={i}>
                                <CodeCell code={code1} diffs={diffs} status={block.status} />
                                <CodeCell code={code2} diffs={diffs} status={block.status} />
                              </React.Fragment>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AccordionDetails>
              </Accordion>
            );
          })}

          {report.nodes.length > 0 && (
            <>
              <Typography variant="h5" component="h2" sx={{ mt: 3 }} gutterBottom>
                Node Differences
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Node</TableCell>
                    <TableCell>Field</TableCell>
                    <TableCell>Car 1</TableCell>
                    <TableCell>Car 2</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.nodes.map(node =>
                    node.status === 'changed' ? (
                      node.changes.map(change => (
                        <TableRow key={`${node.id}-${change.code}`}>
                          <TableCell>
                            {node.name} ({node.id})
                          </TableCell>
                          <TableCell title={change.code}>
                            {getFCodeDescription(change.code)}
                          </TableCell>
                          <TableCell>{change.value1 ?? 'N/A'}</TableCell>
                          <TableCell>{change.value2 ?? 'N/A'}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow key={node.id}>
                        <TableCell>
                          {node.name} ({node.id})
                        </TableCell>
                        <TableCell>Node</TableCell>
                        <TableCell>{node.status === 'only1' ? 'Present' : 'Missing'}</TableCell>
                        <TableCell>{node.status === 'only2' ? 'Present' : 'Missing'}</TableCell>
                      </TableRow>
                    )
                  )}
                </TableBody>
              </Table>
            </>
          )}
        </div>
      )}
    </Box>
  );
};
