'use client';
import Link from 'next/link';
import Image from 'next/image';
import { FaFacebookF, FaInstagram } from 'react-icons/fa';
import { SMART_STEEL_FACEBOOK_URL, smartSteelContact } from '../lib/brandEntity';

export default function Footer({ atlas = false }) {
  return (
    <footer className={`${atlas ? "border-t border-[#dce6ed] bg-[#f3f7fa] text-[#001d2e] [&_.text-gray-300]:text-[#526a78] [&_.text-gray-400]:text-[#647b89] [&_.text-white]:text-[#001d2e] [&_a:hover]:text-[#0043f3] [&_.border-gray-700]:border-[#dce6ed]" : "bg-black text-white"} py-12 px-6`}>
      <div className={`max-w-7xl mx-auto grid ${atlas ? "grid-cols-2 gap-8 lg:grid-cols-5" : "md:grid-cols-5 gap-12"}`}>
        {/* Logo and About */}
        <div className={atlas ? "col-span-2 lg:col-span-1" : "md:col-span-1"}>
          <Link href="/" className="inline-block mb-4">
            <Image src={atlas ? "/Logo.png" : "/LogoWhite.png"} alt="Smart Steel Logo" width={100} height={100} />
          </Link>
          <p className="text-sm text-gray-300">
            Smart Steel South Africa supplies lightweight steel warehouses, roof trusses, solar carports, and modular steel building systems.
          </p>
        </div>

        {/* Company Links */}
        <div>
          <h4 className="text-lg font-semibold mb-4">Company</h4>
          <ul className="space-y-2 text-sm text-gray-300">
            <li><Link href="/company" className="hover:text-[#da1a33]">About Us</Link></li>
            <li><Link href="/sustainability" className="hover:text-[#da1a33]">Sustainability</Link></li>
            <li><Link href="/news" className="hover:text-[#da1a33]">News & Events</Link></li>
          </ul>
        </div>

        {/* Resources */}
        <div>
          <h4 className="text-lg font-semibold mb-4">Resources</h4>
          <ul className="space-y-2 text-sm text-gray-300">
            <li><Link href="/warehouses" className="hover:text-[#da1a33]">Projects &amp; Systems</Link></li>
            <li><Link href="/products" className="hover:text-[#da1a33]">Products &amp; DIY Systems</Link></li>
            <li><Link href="/steel-fabrication-installation" className="hover:text-[#da1a33]">Steel Fabrication &amp; Installation</Link></li>
            <li><Link href="/structural-steel-fabricators" className="hover:text-[#da1a33]">Structural Steel Fabricators</Link></li>
            <li><Link href="/resources" className="hover:text-[#da1a33]">Technical Resources</Link></li>
            <li><Link href="/resources" className="hover:text-[#da1a33]">Installation Guides</Link></li>
            <li><Link href="/warehouse-builder" className="hover:text-[#da1a33]">Warehouse Builder</Link></li>
            <li><Link href="/solar-carports" className="hover:text-[#da1a33]">Solar Carport Regions</Link></li>
          </ul>
        </div>

        {/* Contact & Social */}
        <div>
          <h4 className="text-lg font-semibold mb-4">Contact Us</h4>
          <p className="text-sm text-gray-300 mb-2">Email: <a href={`mailto:${smartSteelContact.email}`} className="hover:text-[#da1a33]">{smartSteelContact.email}</a></p>
          <p className="text-sm text-gray-300 mb-6">Phone: <a href={`tel:${smartSteelContact.telephone}`} className="hover:text-[#da1a33]">{smartSteelContact.displayTelephone}</a></p>

          <div className="flex space-x-4 text-xl">
            <a href={SMART_STEEL_FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Smart Steel on Facebook" className="hover:text-[#da1a33]"><FaFacebookF /></a>
            <a href="https://www.instagram.com/pequeno_homes/" target="_blank" rel="noopener noreferrer" aria-label="Pequeno Home on Instagram" className="hover:text-[#da1a33]"><FaInstagram /></a>
          </div>
        </div>

          {/* City Links */}
        <div>
          <h4 className="text-lg font-semibold mb-4">Warehouse Regions</h4>
          <ul className="space-y-2 text-sm text-gray-300">
            <li>
              <Link href="/warehouse-regions" className="font-semibold text-white hover:text-[#da1a33]">
                All regions
              </Link>
            </li>
            <li><Link href="/warehouses" className="hover:text-[#da1a33]">Warehouse systems</Link></li>
            <li><Link href="/warehouses/lsf" className="hover:text-[#da1a33]">LSF warehouses</Link></li>
            <li><Link href="/products/cflc-diy-warehouse-kits" className="hover:text-[#da1a33]">Atlas warehouse kits</Link></li>
            <li><Link href="/warehouse-cost" className="hover:text-[#da1a33]">Warehouse pricing</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom bar with copyright and privacy link */}
      <div className="border-t border-gray-700 mt-12 pt-6 text-sm text-center text-gray-400">
        &copy; {new Date().getFullYear()} Smart Steel. All rights reserved. &nbsp;|&nbsp;
        <Link href="/privacy" className="hover:text-white underline">Privacy Policy </Link>
        <Link href="/return-policy" className="hover:text-white underline"> Return Policy</Link>
      </div>
    </footer>
  );
}
