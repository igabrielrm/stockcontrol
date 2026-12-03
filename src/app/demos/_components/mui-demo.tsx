"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { useMemo, useState } from "react";
import { useThemeStore } from "@/store/theme-store";

type Tier = "STANDARD" | "CRITICAL" | "FRAGILE";

const TIER_BUFFER: Record<Tier, number> = {
  STANDARD: 0.15,
  CRITICAL: 0.35,
  FRAGILE: 0.25
};

export function MuiDemo() {
  const mode = useThemeStore((state) => state.theme);
  const [batchLabel, setBatchLabel] = useState("Q4 Monitor Shipment");
  const [tier, setTier] = useState<Tier>("CRITICAL");
  const [unitCost, setUnitCost] = useState(179);
  const [units, setUnits] = useState(20);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === "dark" ? "#84adff" : "#2457d6"
          },
          background: {
            paper: mode === "dark" ? "#1d2939" : "#ffffff"
          }
        },
        shape: {
          borderRadius: 10
        }
      }),
    [mode]
  );

  const safeUnits = Math.max(0, Math.trunc(units));
  const safeCost = Math.max(0, unitCost);
  const totalValue = safeUnits * safeCost;
  const safetyBufferUnits = Math.ceil(safeUnits * TIER_BUFFER[tier]);

  return (
    <AppRouterCacheProvider options={{ key: "stockcontrol-mui" }}>
      <ThemeProvider theme={theme}>
        <Card variant="outlined" sx={{ borderColor: "var(--border)" }}>
          <CardContent>
            <Stack spacing={2.25}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 1
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Material UI — Custom-Themed Batch Simulator
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Synced with StockControl&apos;s Zustand {mode} theme via{" "}
                    <code>createTheme</code> + <code>AppRouterCacheProvider</code>
                  </Typography>
                </Box>
                <Chip
                  label={`Buffer: +${Math.round(TIER_BUFFER[tier] * 100)}%`}
                  color={tier === "CRITICAL" ? "warning" : "primary"}
                  size="small"
                />
              </Box>

              <TextField
                label="Shipment batch name"
                size="small"
                fullWidth
                value={batchLabel}
                onChange={(event) => setBatchLabel(event.target.value)}
              />

              <FormControl size="small" fullWidth>
                <InputLabel id="mui-tier-label">Handling tier</InputLabel>
                <Select
                  labelId="mui-tier-label"
                  label="Handling tier"
                  value={tier}
                  onChange={(event) => setTier(event.target.value as Tier)}
                >
                  <MenuItem value="STANDARD">Standard (+15% buffer)</MenuItem>
                  <MenuItem value="CRITICAL">Critical SLA (+35% buffer)</MenuItem>
                  <MenuItem value="FRAGILE">Fragile (+25% buffer)</MenuItem>
                </Select>
              </FormControl>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="Unit cost (USD)"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
                  value={unitCost}
                  onChange={(event) => setUnitCost(Number(event.target.value) || 0)}
                />
                <TextField
                  label="Batch units"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={units}
                  onChange={(event) => setUnits(Number(event.target.value) || 0)}
                />
              </Stack>

              <Alert severity={totalValue > 5000 ? "info" : "success"}>
                <strong>{batchLabel || "Batch"}:</strong> ${totalValue.toFixed(2)} total valuation
                · Recommended safety stock reserve: <strong>{safetyBufferUnits}</strong> unit(s).
              </Alert>

              <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  variant="contained"
                  size="small"
                  onClick={() => {
                    setBatchLabel("Q4 Monitor Shipment");
                    setTier("CRITICAL");
                    setUnitCost(179);
                    setUnits(20);
                  }}
                >
                  Reset simulator
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
