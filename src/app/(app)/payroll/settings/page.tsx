import Link from "next/link";
import { Landmark, Layers } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Page, SectionTitle } from "@/components/ui/Page";
import { Table, TBody, Td, Th, THead } from "@/components/ui/Table";
import { TabLinks } from "@/components/ui/TabLinks";
import { requirePermission } from "@/lib/auth/current";
import { addMonths, monthKeyOf, todayIso } from "@/lib/dates";
import { formatDate, money } from "@/lib/format";
import { listComponents, listStatutorySettings } from "@/lib/payroll/repository";
import { saveComponentAction, saveStatutoryAction } from "./actions";

export const metadata = { title: "Payroll Settings" };

const pct = (v: number) => `${+(v * 100).toFixed(3)}%`;

export default async function PayrollSettingsPage({ searchParams }: PageProps<"/payroll/settings">) {
  await requirePermission("payroll.configure");
  const sp = await searchParams;
  const tab = sp.tab === "components" ? "components" : "statutory";
  const [settings, components] = await Promise.all([listStatutorySettings(), listComponents()]);
  const today = todayIso();
  const current = settings.find((s) => s.effectiveFrom <= today) ?? settings[settings.length - 1];
  const editComponent = components.find((c) => c.id === Number(sp.edit));

  return (
    <Page title="Payroll Settings" description="Statutory deduction rates and the pay components used in salary structures.">
      <TabLinks
        label="Settings"
        tabs={[
          { href: "/payroll/settings", label: "Statutory rates", icon: Landmark, active: tab === "statutory" },
          { href: "/payroll/settings?tab=components", label: "Pay components", icon: Layers, active: tab === "components" },
        ]}
      />
      {tab === "statutory" ? (
        <>
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Rates are effective-dated: each payroll uses the latest settings that started on or before its month. Confirm rates against current KRA, NSSF and
            SHA guidance before processing.
          </p>
          <Card className="p-4 sm:p-5">
            <SectionTitle>Rate history</SectionTitle>
            <Table minWidth={900}>
              <THead>
                <Th>Effective from</Th>
                <Th>PAYE bands</Th>
                <Th className="text-right">Relief</Th>
                <Th>NSSF</Th>
                <Th>SHIF</Th>
                <Th>Housing levy</Th>
                <Th>Notes</Th>
              </THead>
              <TBody>
                {settings.map((s) => (
                  <tr key={s.id} className="align-top">
                    <Td className="whitespace-nowrap font-medium">
                      {formatDate(s.effectiveFrom)} {s === current && <Badge tone="green">Current</Badge>}
                      {s.effectiveFrom > today && <Badge tone="blue">Upcoming</Badge>}
                    </Td>
                    <Td className="text-sm">
                      {s.payeBands.map((b, i) => (
                        <span key={i} className="block">
                          {b.upTo === null ? "Above" : `Up to ${money(b.upTo, { whole: true, prefix: false })}`}: {pct(b.rate)}
                        </span>
                      ))}
                    </Td>
                    <Td className="text-right">{money(s.personalRelief, { whole: true })}</Td>
                    <Td className="text-sm">
                      {pct(s.nssfRate)} each
                      <span className="block text-muted">
                        LEL {money(s.nssfLowerLimit, { whole: true, prefix: false })} · UEL {money(s.nssfUpperLimit, { whole: true, prefix: false })}
                      </span>
                    </Td>
                    <Td className="text-sm">
                      {pct(s.shifRate)}
                      <span className="block text-muted">min {money(s.shifMinimum, { whole: true })}</span>
                    </Td>
                    <Td className="text-sm">
                      {pct(s.housingLevyRate)} + {pct(s.housingLevyRate)}
                      <span className="block text-muted">{s.deductShifAhlBeforePaye ? "SHIF & levy deducted before PAYE" : "Not deducted before PAYE"}</span>
                    </Td>
                    <Td className="max-w-56 text-sm text-slate-600">{s.notes ?? "—"}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>
          {current && (
            <Card className="p-4 sm:p-5">
              <SectionTitle>Add or update an effective-dated rate set</SectionTitle>
              <ActionForm action={saveStatutoryAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Field label="Effective from (1st of month)" htmlFor="effective_from" hint="Using an existing date replaces that rate set.">
                  <Input id="effective_from" name="effective_from" type="date" required defaultValue={`${addMonths(monthKeyOf(today), 1)}-01`} />
                </Field>
                <Field label="Personal relief (KSh / month)" htmlFor="personal_relief">
                  <Input id="personal_relief" name="personal_relief" type="number" step="0.01" min="0" required defaultValue={current.personalRelief} />
                </Field>
                <Field label="NSSF rate (%) — employee and employer each" htmlFor="nssf_rate">
                  <Input id="nssf_rate" name="nssf_rate" type="number" step="0.001" min="0" max="100" required defaultValue={current.nssfRate * 100} />
                </Field>
                <Field label="NSSF lower earnings limit" htmlFor="nssf_lower_limit">
                  <Input id="nssf_lower_limit" name="nssf_lower_limit" type="number" step="1" min="0" required defaultValue={current.nssfLowerLimit} />
                </Field>
                <Field label="NSSF upper earnings limit" htmlFor="nssf_upper_limit">
                  <Input id="nssf_upper_limit" name="nssf_upper_limit" type="number" step="1" min="0" required defaultValue={current.nssfUpperLimit} />
                </Field>
                <Field label="SHIF rate (%)" htmlFor="shif_rate">
                  <Input id="shif_rate" name="shif_rate" type="number" step="0.001" min="0" max="100" required defaultValue={current.shifRate * 100} />
                </Field>
                <Field label="SHIF minimum (KSh)" htmlFor="shif_minimum">
                  <Input id="shif_minimum" name="shif_minimum" type="number" step="1" min="0" required defaultValue={current.shifMinimum} />
                </Field>
                <Field label="Housing levy rate (%) — each side" htmlFor="housing_levy_rate">
                  <Input id="housing_levy_rate" name="housing_levy_rate" type="number" step="0.001" min="0" max="100" required defaultValue={current.housingLevyRate * 100} />
                </Field>
                <Field label="PAYE bands (monthly)" htmlFor="paye_bands" hint='One per line: "24000 10%" … ending with "rest 35%".' className="md:col-span-2">
                  <Textarea
                    id="paye_bands"
                    name="paye_bands"
                    rows={5}
                    required
                    className="font-mono text-sm"
                    defaultValue={current.payeBands.map((b) => `${b.upTo ?? "rest"} ${+(b.rate * 100).toFixed(3)}%`).join("\n")}
                  />
                </Field>
                <Field label="Notes" htmlFor="notes" className="md:col-span-2">
                  <Textarea id="notes" name="notes" rows={2} placeholder="Source / gazette reference" />
                </Field>
                <div className="flex flex-col gap-3 md:col-span-2 xl:col-span-4">
                  <Checkbox name="deduct_before_paye" defaultChecked={current.deductShifAhlBeforePaye} label="Deduct SHIF and Housing Levy from taxable pay before PAYE" />
                  <div>
                    <SubmitButton>Save rate set</SubmitButton>
                  </div>
                </div>
              </ActionForm>
            </Card>
          )}
        </>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="p-4 sm:p-5">
            <SectionTitle>Pay components</SectionTitle>
            <Table minWidth={520}>
              <THead>
                <Th>Code</Th>
                <Th>Name</Th>
                <Th>Type</Th>
                <Th>Tax</Th>
                <Th>Status</Th>
                <Th className="text-right">Action</Th>
              </THead>
              <TBody>
                {components.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-mono text-sm">{c.code}</Td>
                    <Td className="font-medium">{c.name}</Td>
                    <Td>{c.kind === "earning" ? <Badge tone="green">Earning</Badge> : <Badge tone="red">Deduction</Badge>}</Td>
                    <Td className="text-sm">{c.kind === "earning" ? (c.taxable ? "Taxable" : "Non-taxable") : "—"}</Td>
                    <Td>{c.is_active ? <Badge tone="blue">Active</Badge> : <Badge>Inactive</Badge>}</Td>
                    <Td className="text-right">
                      <Link href={`/payroll/settings?tab=components&edit=${c.id}`} className="text-sm font-semibold text-brand hover:underline">
                        Edit
                      </Link>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>
          <Card className="h-fit p-4 sm:p-5">
            <SectionTitle
              action={editComponent && <Link href="/payroll/settings?tab=components" className="text-sm font-semibold text-brand">Add new instead</Link>}
            >
              {editComponent ? `Edit ${editComponent.name}` : "Add pay component"}
            </SectionTitle>
            <ActionForm key={editComponent?.id ?? "new"} action={saveComponentAction} resetOnSuccess={!editComponent} className="space-y-3">
              {editComponent && <input type="hidden" name="id" value={editComponent.id} />}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Code" htmlFor="pc-code">
                  <Input id="pc-code" name="code" required defaultValue={editComponent?.code} className="uppercase" />
                </Field>
                <Field label="Type" htmlFor="pc-kind">
                  <Select id="pc-kind" name="kind" defaultValue={editComponent?.kind ?? "earning"}>
                    <option value="earning">Earning</option>
                    <option value="deduction">Deduction</option>
                  </Select>
                </Field>
              </div>
              <Field label="Name" htmlFor="pc-name">
                <Input id="pc-name" name="name" required defaultValue={editComponent?.name} />
              </Field>
              <Checkbox name="taxable" defaultChecked={editComponent?.taxable ?? true} label="Taxable (earnings only)" />
              {editComponent && <Checkbox name="is_active" defaultChecked={editComponent.is_active} label="Active" />}
              <SubmitButton>{editComponent ? "Save component" : "Add component"}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      )}
    </Page>
  );
}
