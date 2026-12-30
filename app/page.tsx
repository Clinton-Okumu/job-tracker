import ImageTabs from "@/components/image-tabs";
import { Button } from "@/components/ui/button";
import { ArrowRight, Briefcase, CheckCircle2, TrendingUp } from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Hero Section */}
        <section className="container mx-auto px-4 py-14 sm:py-24 lg:py-32">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="mb-5 text-3xl font-bold tracking-tight text-black sm:mb-6 sm:text-5xl lg:text-6xl">
              A better way to track your job application.
            </h1>
            <p className="mb-8 text-base text-muted-foreground sm:mb-10 sm:text-xl">
              Capture, organize, and manage your job search in one place.
            </p>
            <div className="flex flex-col items-center gap-4">
              <Button
                asChild
                size="lg"
                className="h-12 w-full px-8 text-base font-medium sm:w-auto sm:text-lg"
              >
                <Link href="/sign-up">
                  Start for free <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <p className="text-sm text-muted-foreground">
                Free forever. No credit card required.
              </p>
            </div>
          </div>
        </section>

        {/* Hero Images Section with Tabs */}
        <ImageTabs />

        {/* Features Section */}
        <section className="border-t bg-white py-14 sm:py-24">
          <div className="container mx-auto px-4">
            <div className="grid gap-8 md:grid-cols-3 md:gap-12">
              <div className="flex flex-col">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Briefcase className="h-6 w-6 text-primary" />
                </div>
                <h2 className="mb-2.5 text-xl font-semibold text-black sm:mb-3 sm:text-2xl">
                  Organize Applications
                </h2>
                <p className="text-muted-foreground">
                  Create custom boards and columns to track your job
                  applications at every stage of the process.
                </p>
              </div>
              <div className="flex flex-col">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <h2 className="mb-2.5 text-xl font-semibold text-black sm:mb-3 sm:text-2xl">
                  Track Progress
                </h2>
                <p className="text-muted-foreground">
                  Monitor your application status from applied to interview to
                  offer with visual Kanban boards.
                </p>
              </div>
              <div className="flex flex-col">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                </div>
                <h2 className="mb-2.5 text-xl font-semibold text-black sm:mb-3 sm:text-2xl">
                  Stay Organized
                </h2>
                <p className="text-muted-foreground">
                  Never lose track of an application. Keep all your job search
                  information in one centralized place.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
