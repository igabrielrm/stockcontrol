"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFormik } from "formik";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as Yup from "yup";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Toast } from "@/components/ui/toast";

interface DemoItemValues {
  sku: string;
  name: string;
  unitPrice: number;
  minStock: number;
  category: string;
}

const formikValidationSchema = Yup.object({
  sku: Yup.string()
    .trim()
    .min(3, "SKU must be at least 3 characters.")
    .max(32, "SKU cannot exceed 32 characters.")
    .required("SKU is required."),
  name: Yup.string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .required("Product name is required."),
  unitPrice: Yup.number()
    .typeError("Unit price must be a number.")
    .min(0, "Unit price cannot be negative.")
    .required("Unit price is required."),
  minStock: Yup.number()
    .typeError("Minimum stock must be an integer.")
    .integer("Minimum stock must be a whole number.")
    .min(0, "Minimum stock cannot be negative.")
    .required("Minimum stock is required."),
  category: Yup.string().required("Category is required.")
});

const rhfValidationSchema = z.object({
  sku: z.string().trim().min(3, "SKU must be at least 3 characters.").max(32),
  name: z.string().trim().min(2, "Product name must be at least 2 characters."),
  unitPrice: z.coerce.number().finite().min(0, "Unit price cannot be negative."),
  minStock: z.coerce.number().int("Minimum stock must be a whole number.").min(0),
  category: z.string().min(1, "Category is required.")
});

const COMPARISON_ROWS = [
  {
    criterion: "Input state model",
    formik: "Controlled components; every keystroke updates React state via Formik context.",
    rhf: "Uncontrolled DOM refs by default; reads values on demand or subscription."
  },
  {
    criterion: "Re-renders on typing",
    formik: "Re-renders the form tree on each value/touched update unless manually memoized.",
    rhf: "Isolated field updates; parent form rarely re-renders during typing."
  },
  {
    criterion: "Validation ecosystem",
    formik: "First-class Yup support (`validationSchema`); Zod requires a custom adapter.",
    rhf: "Official `@hookform/resolvers` adapters for Zod, Yup, Valibot, and Joi."
  },
  {
    criterion: "TypeScript & React 19",
    formik: "Older v2 architecture; requires `--legacy-peer-deps` on React 19.",
    rhf: "Native React 19 support with end-to-end `z.infer` type inference."
  },
  {
    criterion: "StockControl decision",
    formik: "Evaluated in /demos for academic comparison with legacy/enterprise forms.",
    rhf: "Selected for Login, Products CRUD, and Stock Movements production modules."
  }
];

export function FormComparisonDemo() {
  const [formikResult, setFormikResult] = useState<DemoItemValues | null>(null);
  const [rhfResult, setRhfResult] = useState<DemoItemValues | null>(null);

  const formik = useFormik<DemoItemValues>({
    initialValues: {
      sku: "DEMO-101",
      name: "Barcode Scanner",
      unitPrice: 89.5,
      minStock: 4,
      category: "Electronics"
    },
    validationSchema: formikValidationSchema,
    onSubmit: (values) => {
      setFormikResult(values);
    }
  });

  const rhfForm = useForm<DemoItemValues>({
    resolver: zodResolver(rhfValidationSchema),
    defaultValues: {
      sku: "DEMO-202",
      name: "Thermal Label Printer",
      unitPrice: 149.0,
      minStock: 3,
      category: "Office Supplies"
    }
  });

  return (
    <section className="content-grid" aria-label="Formik versus React Hook Form comparison">
      <div className="demo-grid">
        <Card
          title="Formik + Yup"
          action={<Badge variant="warning">Controlled state</Badge>}
        >
          <form className="form-grid" onSubmit={formik.handleSubmit} noValidate>
            <Input
              label="SKU"
              name="formik-sku"
              value={formik.values.sku}
              onChange={(event) => void formik.setFieldValue("sku", event.target.value)}
              onBlur={() => void formik.setFieldTouched("sku", true)}
              error={formik.touched.sku ? formik.errors.sku : undefined}
            />
            <Input
              label="Product name"
              name="formik-name"
              value={formik.values.name}
              onChange={(event) => void formik.setFieldValue("name", event.target.value)}
              onBlur={() => void formik.setFieldTouched("name", true)}
              error={formik.touched.name ? formik.errors.name : undefined}
            />
            <Input
              label="Unit price (USD)"
              name="formik-unitPrice"
              type="number"
              step="0.01"
              value={formik.values.unitPrice}
              onChange={(event) => void formik.setFieldValue("unitPrice", event.target.value)}
              onBlur={() => void formik.setFieldTouched("unitPrice", true)}
              error={formik.touched.unitPrice ? formik.errors.unitPrice : undefined}
            />
            <Input
              label="Minimum stock"
              name="formik-minStock"
              type="number"
              value={formik.values.minStock}
              onChange={(event) => void formik.setFieldValue("minStock", event.target.value)}
              onBlur={() => void formik.setFieldTouched("minStock", true)}
              error={formik.touched.minStock ? formik.errors.minStock : undefined}
            />
            <Select
              label="Category"
              name="formik-category"
              value={formik.values.category}
              onChange={(event) => void formik.setFieldValue("category", event.target.value)}
              onBlur={() => void formik.setFieldTouched("category", true)}
              error={formik.touched.category ? formik.errors.category : undefined}
            >
              <option value="">Select category…</option>
              <option value="Electronics">Electronics</option>
              <option value="Office Supplies">Office Supplies</option>
              <option value="Furniture">Furniture</option>
            </Select>
            <div className="page-actions">
              <Button type="submit">Validate with Formik</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  formik.resetForm();
                  setFormikResult(null);
                }}
              >
                Reset
              </Button>
            </div>
            {formikResult && (
              <Toast variant="success">
                Formik validated <code>{formikResult.sku}</code> ({formikResult.name}) at $
                {Number(formikResult.unitPrice).toFixed(2)}.
              </Toast>
            )}
          </form>
        </Card>

        <Card
          title="React Hook Form + Zod"
          action={<Badge variant="success">Uncontrolled refs</Badge>}
        >
          <form
            className="form-grid"
            onSubmit={rhfForm.handleSubmit((values) => setRhfResult(values))}
            noValidate
          >
            <Input
              label="SKU"
              id="rhf-sku"
              {...rhfForm.register("sku")}
              error={rhfForm.formState.errors.sku?.message}
            />
            <Input
              label="Product name"
              id="rhf-name"
              {...rhfForm.register("name")}
              error={rhfForm.formState.errors.name?.message}
            />
            <Input
              label="Unit price (USD)"
              id="rhf-unitPrice"
              type="number"
              step="0.01"
              {...rhfForm.register("unitPrice")}
              error={rhfForm.formState.errors.unitPrice?.message}
            />
            <Input
              label="Minimum stock"
              id="rhf-minStock"
              type="number"
              {...rhfForm.register("minStock")}
              error={rhfForm.formState.errors.minStock?.message}
            />
            <Select
              label="Category"
              id="rhf-category"
              {...rhfForm.register("category")}
              error={rhfForm.formState.errors.category?.message}
            >
              <option value="">Select category…</option>
              <option value="Electronics">Electronics</option>
              <option value="Office Supplies">Office Supplies</option>
              <option value="Furniture">Furniture</option>
            </Select>
            <div className="page-actions">
              <Button type="submit">Validate with RHF + Zod</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  rhfForm.reset();
                  setRhfResult(null);
                }}
              >
                Reset
              </Button>
            </div>
            {rhfResult && (
              <Toast variant="success">
                RHF + Zod validated <code>{rhfResult.sku}</code> ({rhfResult.name}) at $
                {rhfResult.unitPrice.toFixed(2)}.
              </Toast>
            )}
          </form>
        </Card>
      </div>

      <Card title="Formik vs React Hook Form comparison matrix">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Criterion</th>
                <th>Formik (+ Yup)</th>
                <th>React Hook Form (+ Zod)</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.criterion}>
                  <td><strong>{row.criterion}</strong></td>
                  <td>{row.formik}</td>
                  <td>{row.rhf}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
