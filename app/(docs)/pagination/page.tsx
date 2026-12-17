"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function PaginationPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/docs#pagination")
  }, [router])

  return <Link href="/docs#pagination">Go to the pagination docs</Link>
}
