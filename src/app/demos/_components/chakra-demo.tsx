"use client";

import {
  Badge as ChakraBadge,
  Box,
  Button as ChakraButton,
  Card as ChakraCard,
  ChakraProvider,
  createSystem,
  defaultConfig,
  Field,
  HStack,
  Input as ChakraInput,
  NativeSelect,
  Stack,
  Text
} from "@chakra-ui/react";
import { useState } from "react";

const isolatedChakraSystem = createSystem(defaultConfig, {
  preflight: false
});

export function ChakraDemo() {
  const [productName, setProductName] = useState("USB-C Docking Station");
  const [category, setCategory] = useState("Electronics");
  const [currentStock, setCurrentStock] = useState(14);
  const [dailyUsage, setDailyUsage] = useState(3);
  const [leadTimeDays, setLeadTimeDays] = useState(5);

  const safeUsage = Math.max(dailyUsage, 0);
  const daysOfCover =
    safeUsage === 0 ? Infinity : Math.floor(Math.max(currentStock, 0) / safeUsage);
  const reorderNeeded =
    safeUsage > 0 && daysOfCover <= Math.max(leadTimeDays, 0);

  return (
    <ChakraProvider value={isolatedChakraSystem}>
      <Box
        borderWidth="1px"
        borderColor="var(--border)"
        borderRadius="12px"
        bg="var(--surface)"
        color="var(--foreground)"
        p="5"
      >
        <ChakraCard.Root variant="outline" bg="transparent" borderColor="var(--border)">
          <ChakraCard.Header pb="3">
            <HStack justify="space-between" align="center" flexWrap="wrap" gap="2">
              <Box>
                <ChakraCard.Title fontSize="lg" fontWeight="bold">
                  Chakra UI v3 — Restock Runway Estimator
                </ChakraCard.Title>
                <Text fontSize="sm" color="var(--muted)" mt="1">
                  Isolated with <code>createSystem(defaultConfig, &#123; preflight: false &#125;)</code>
                </Text>
              </Box>
              <ChakraBadge colorPalette={reorderNeeded ? "orange" : "green"} variant="subtle">
                {reorderNeeded ? "Reorder recommended" : "Healthy coverage"}
              </ChakraBadge>
            </HStack>
          </ChakraCard.Header>

          <ChakraCard.Body>
            <Stack gap="4">
              <Field.Root>
                <Field.Label>Item label</Field.Label>
                <ChakraInput
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  borderColor="var(--border)"
                  px="3"
                />
              </Field.Root>

              <Field.Root>
                <Field.Label>Warehouse group</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    borderColor="var(--border)"
                    px="3"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Furniture">Furniture</option>
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Field.Root>

              <HStack gap="3" flexWrap="wrap">
                <Field.Root flex="1" minW="120px">
                  <Field.Label>Current stock</Field.Label>
                  <ChakraInput
                    type="number"
                    min={0}
                    value={currentStock}
                    onChange={(event) => setCurrentStock(Number(event.target.value) || 0)}
                    borderColor="var(--border)"
                    px="3"
                  />
                </Field.Root>
                <Field.Root flex="1" minW="120px">
                  <Field.Label>Daily usage</Field.Label>
                  <ChakraInput
                    type="number"
                    min={0}
                    value={dailyUsage}
                    onChange={(event) => setDailyUsage(Number(event.target.value) || 0)}
                    borderColor="var(--border)"
                    px="3"
                  />
                </Field.Root>
                <Field.Root flex="1" minW="120px">
                  <Field.Label>Supplier lead (days)</Field.Label>
                  <ChakraInput
                    type="number"
                    min={0}
                    value={leadTimeDays}
                    onChange={(event) => setLeadTimeDays(Number(event.target.value) || 0)}
                    borderColor="var(--border)"
                    px="3"
                  />
                </Field.Root>
              </HStack>

              <Box
                p="3"
                borderRadius="8px"
                borderWidth="1px"
                borderColor="var(--border)"
              >
                <Text fontSize="sm">
                  <strong>{productName || "Item"}</strong> ({category}):{" "}
                  {daysOfCover === Infinity
                    ? "Unlimited runway at 0 daily usage."
                    : `${daysOfCover} day(s) of stock remaining vs ${leadTimeDays} day supplier lead time.`}
                </Text>
              </Box>
            </Stack>
          </ChakraCard.Body>

          <ChakraCard.Footer pt="3" justifyContent="flex-end">
            <ChakraButton
              size="sm"
              variant="outline"
              onClick={() => {
                setProductName("USB-C Docking Station");
                setCategory("Electronics");
                setCurrentStock(14);
                setDailyUsage(3);
                setLeadTimeDays(5);
              }}
            >
              Reset sample
            </ChakraButton>
          </ChakraCard.Footer>
        </ChakraCard.Root>
      </Box>
    </ChakraProvider>
  );
}
