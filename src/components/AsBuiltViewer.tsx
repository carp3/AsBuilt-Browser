import React from 'react';
import {
  Box,
  Typography,
  Paper,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ParsedAsBuilt } from '../types';
import { getErrors, getModuleGroups, getNodes, getVin } from '../lib/asbuilt';
import { getFCodeDescription, getNodeModuleName } from '../constants/moduleMapping';

interface AsBuiltViewerProps {
  data: ParsedAsBuilt | null;
}

export const AsBuiltViewer: React.FC<AsBuiltViewerProps> = ({ data }) => {
  const vehicle = data?.AS_BUILT_DATA?.VEHICLE;
  if (!vehicle) return null;

  const nodes = getNodes(vehicle);
  const fCodes = [...new Set(nodes.flatMap(node => Object.keys(node.codes)))].sort();
  const modules = getModuleGroups(vehicle);
  const errors = getErrors(vehicle);

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3, bgcolor: 'primary.dark' }}>
        <Typography variant="h5" gutterBottom>
          VIN: {getVin(vehicle)}
        </Typography>
      </Paper>

      {errors.length > 0 && (
        <Paper sx={{ p: 3, mb: 3, bgcolor: 'error.dark' }}>
          <Typography variant="h6" color="error.contrastText" gutterBottom>
            Errors Found
          </Typography>
          {errors.map((error, index) => (
            <Typography key={index} color="error.contrastText">
              {error.code}: {error.message}
            </Typography>
          ))}
        </Paper>
      )}

      {nodes.length > 0 && (
        <Accordion sx={{ mb: 2 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h6">Nodes</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Node ID</TableCell>
                    {fCodes.map(code => (
                      <TableCell key={code} title={code}>
                        {getFCodeDescription(code)}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {nodes.map(node => (
                    <TableRow key={node.id}>
                      <TableCell title={node.id}>{getNodeModuleName(node.id)}</TableCell>
                      {fCodes.map(code => (
                        <TableCell key={code}>{node.codes[code] ?? ''}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </AccordionDetails>
        </Accordion>
      )}

      {modules.map(module => {
        const columns = Math.max(3, ...module.blocks.map(block => block.codes.length));
        return (
          <Accordion key={module.id} sx={{ mb: 2 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="h6">{module.name}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Label</TableCell>
                      {Array.from({ length: columns }, (_, i) => (
                        <TableCell key={i}>Code {i + 1}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {module.blocks.map((block, index) => (
                      <TableRow key={`${block.label}-${index}`}>
                        <TableCell>{block.label}</TableCell>
                        {Array.from({ length: columns }, (_, i) => (
                          <TableCell key={i} sx={{ fontFamily: 'monospace' }}>
                            {block.codes[i] ?? ''}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
};
