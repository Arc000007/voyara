use anchor_lang::prelude::*;

declare_id!("EJJinvaDhpX4SjU7WMQi9yj1kTeooCXq3izoCp8ScqWv");

#[program]
pub mod emergency_alert {
    use super::*;

    pub fn record_alert(ctx: Context<Create>, reference: [u8; 32], kind: u8) -> Result<()> {
        let r = &mut ctx.accounts.record;
        let actor = ctx.accounts.actor.key();
        let peer = ctx.accounts.peer.key();
        require!(reference != [0; 32] && actor != peer, Fault::Invalid);
        require!((1..=3).contains(&kind), Fault::Invalid);
        r.reference = reference;
        r.traveller = actor;
        r.operator = peer;
        r.state = 1;
        r.kind = kind;
        emit!(Changed { reference, state: 1 });
        Ok(())
    }

    pub fn acknowledge(ctx: Context<Update>) -> Result<()> {
        transition(ctx, 1, 2)
    }

    pub fn resolve(ctx: Context<Update>) -> Result<()> {
        transition(ctx, 2, 3)
    }
}

fn transition(ctx: Context<Update>, from: u8, to: u8) -> Result<()> {
    let r = &mut ctx.accounts.record;
    require!(ctx.accounts.actor.key() == r.operator && r.state == from, Fault::Invalid);
    r.state = to;
    emit!(Changed { reference: r.reference, state: to });
    Ok(())
}

#[derive(Accounts)]
#[instruction(reference: [u8; 32])]
pub struct Create<'info> {
    #[account(mut)]
    pub actor: Signer<'info>,
    pub peer: Signer<'info>,
    #[account(init, payer = actor, space = 8 + Record::INIT_SPACE,
              seeds = [actor.key().as_ref(), reference.as_ref()], bump)]
    pub record: Account<'info, Record>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Update<'info> {
    pub actor: Signer<'info>,
    #[account(mut)]
    pub record: Account<'info, Record>,
}

#[account]
#[derive(InitSpace)]
pub struct Record {
    pub reference: [u8; 32],
    pub traveller: Pubkey,
    pub operator: Pubkey,
    pub state: u8,
    pub kind: u8,
}

#[event]
pub struct Changed {
    pub reference: [u8; 32],
    pub state: u8,
}

#[error_code]
pub enum Fault {
    #[msg("Invalid participant, reference or transition")]
    Invalid,
}
