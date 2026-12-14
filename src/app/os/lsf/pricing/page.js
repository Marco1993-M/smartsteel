"use client"

import { useEffect, useState } from "react"
import { supabase } from "../../../../lib/supabase"
import ResidentialEstimator from "../../../../components/os/ResidentialEstimator"

export default function LsfPricingPage() {
  const [owner, setOwner] = useState(null)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => setOwner(session?.user.id))
    return () => subscription.unsubscribe()
  }, [])
  return owner ? <ResidentialEstimator key={owner} owner={owner} /> : null
}
