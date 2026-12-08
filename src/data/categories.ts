import type { Category } from "@/data/types"
import { unsplash } from "@/data/unsplash"

export const categories: Category[] = [
  {
    id: "cat-gpus",
    slug: "gpus",
    name: "GPUs",
    description: "Graphics cards for 4K gaming, streaming and AI workloads.",
    icon: "Gpu",
    image: unsplash("1624701928517-44c8ac49d93c"),
    type: "physical",
  },
  {
    id: "cat-cpus",
    slug: "cpus",
    name: "CPUs",
    description: "Desktop processors from AMD and Intel for every build.",
    icon: "Cpu",
    image: unsplash("1591799264318-7e6ef8ddb7ea"),
    type: "physical",
  },
  {
    id: "cat-peripherals",
    slug: "peripherals",
    name: "Peripherals",
    description: "Keyboards, mice, headphones and monitors that feel great.",
    icon: "Keyboard",
    image: unsplash("1618384887929-16ec33fab9ef"),
    type: "physical",
  },
  {
    id: "cat-laptops",
    slug: "laptops",
    name: "Laptops",
    description: "Ultrabooks and gaming laptops for work and play.",
    icon: "Laptop",
    image: unsplash("1517336714731-489689fd1ca8"),
    type: "physical",
  },
  {
    id: "cat-web-development",
    slug: "web-development",
    name: "Web Development",
    description: "Fast, modern websites and online stores, built for you.",
    icon: "Code",
    image: unsplash("1547658719-da2b51169166"),
    type: "service",
  },
  {
    id: "cat-design-services",
    slug: "design-services",
    name: "Design Services",
    description: "Logos, brand identities and UI design by expert designers.",
    icon: "Palette",
    image: unsplash("1561070791-2526d30994b5"),
    type: "service",
  },
]
