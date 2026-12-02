import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

// TODO: Member 2 - Add the Formik versus React Hook Form comparison, Chakra UI showcase, and themed Material UI screen.

export default function TechnologyDemosPage() {
  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <h1>Technology demonstrations</h1>
          <p className="page-description">Independent comparison modules for the course deliverables.</p>
        </div>
        <Badge variant="info">Member 2</Badge>
      </header>
      <section className="content-grid demo-grid">
        <Card title="Formik and React Hook Form">
          <p className="page-description">Add equivalent validation examples and a comparison table.</p>
        </Card>
        <Card title="Chakra UI">
          <p className="page-description">Showcase accessible Chakra UI components in an isolated demo.</p>
        </Card>
        <Card title="Material UI">
          <p className="page-description">Add a custom-themed Material UI example screen.</p>
        </Card>
      </section>
    </main>
  );
}
