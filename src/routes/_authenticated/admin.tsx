import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  deleteLead,
  getAdminSettings,
  getMyAccess,
  listLeads,
  listPayments,
  setPaymentStatus,
  updateLead,
  updatePlan,
  updateSettings,
  updateCryptoSettings,
} from "@/lib/admin.functions";
import { canAdminSet, type PaymentStatus } from "@/lib/payments";
import { downloadCsv } from "@/lib/csv";
import { pageHead } from "@/lib/seo";
import { F2PoolReadOnlyPanel } from "@/components/admin/F2PoolReadOnlyPanel";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () =>
    pageHead("Agency admin", "Private lead, payment and settings administration.ֻǱ˞￿